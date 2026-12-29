import { SourceMap, SourceSpot, type Block, type PackedSpot, type Spot } from '@reflex/spots'
import { Column, onlyRow, type Sql } from './sql.ts'

/** How many spots of a problem are told. */
const MOST = 10

/** Where errors of a problem arose in a version, and how many. */
export type SpotOfErrors = Spot & { readonly version: string; readonly errors: number }

/** The source map of a packed file, with the digest of what the makers handed over. */
export type MapOfFile = { readonly digest: string; readonly blocks: readonly Block[] }

type Met = { readonly problem: number; readonly times: number }

const isBlock = (value: object): value is Block => 'files' in value && 'runs' in value

/** Where errors arose in the makers' own code: docs/specs/007-problems/spots.md. */
export const Spots = {
  in: (sql: Sql) => {
    const lookUp = (version: string, { file, line, column }: PackedSpot): Spot | null => {
      if (SourceSpot.isIn({ file })) return { file, line }

      const [row] = sql.run(
        `SELECT block FROM blocks
        WHERE mapped = (SELECT files ->> ('$."' || ?2 || '"') FROM maps WHERE version = ?1)
          AND (line, column) <= (?3, ?4)
        ORDER BY line DESC, column DESC LIMIT 1`,
        version,
        file,
        line,
        column,
      )
      if (row === undefined) return null
      return SourceMap.find(Column.json(row, 'block', isBlock), { line, column })
    }

    const find = (version: string, at: readonly PackedSpot[]): Spot | null => {
      let first: Spot | null = null
      for (const packed of at) {
        const spot = lookUp(version, packed)
        if (spot !== null && SourceMap.isOwn(spot)) return spot
        first ??= spot
      }
      return first
    }

    /** Adds these files to those of a version, or puts them in the place of what it had. */
    const belongTo = (
      version: string,
      files: Readonly<Record<string, number>>,
      now: number,
    ): void => {
      sql.run(
        `INSERT INTO maps (version, files, put) VALUES (?, ?, ?)
        ON CONFLICT DO UPDATE SET files = json_patch(files, excluded.files), put = excluded.put`,
        version,
        JSON.stringify(files),
        now,
      )
    }

    const add = ({ digest, blocks }: MapOfFile): number => {
      const row = onlyRow(
        sql.run(
          `INSERT INTO mapped (digest, blocks) VALUES (?, ?) RETURNING number`,
          digest,
          blocks.length,
        ),
      )
      const number = Column.number(row, 'number')
      for (const block of blocks) {
        sql.run(
          `INSERT INTO blocks (mapped, line, column, block) VALUES (?, ?, ?, ?)`,
          number,
          block.line,
          block.column,
          JSON.stringify(block),
        )
      }
      return number
    }

    /** Lets go of every source map that no version has any more. */
    const dropUnused = (): void => {
      const unused = sql.run(
        `DELETE FROM mapped WHERE number NOT IN (SELECT value FROM maps, json_each(maps.files))
        RETURNING number`,
      )
      for (const row of unused) {
        sql.run(`DELETE FROM blocks WHERE mapped = ?`, Column.number(row, 'number'))
      }
    }

    return {
      /** The first in the makers' own code, or else the first of all, or null when nothing tells it. */
      find,

      /** The versions of which something is kept. */
      versions: (): readonly string[] =>
        sql.run(`SELECT version FROM maps`).map((row) => Column.text(row, 'version')),

      /** Whether something of a version came from this file. */
      isIn: (version: string, file: string): boolean =>
        sql.run(
          `SELECT 1 FROM maps, json_each(maps.files) AS its
            JOIN blocks ON mapped = its.value, json_each(block, '$.files') AS source
          WHERE version = ? AND source.value = ? LIMIT 1`,
          version,
          file,
        ).length > 0,

      /**
       * Notes which packed files a version has, each with the digest of its source map, and gives
       * those whose map is not kept yet.
       */
      announce: (
        version: string,
        files: Readonly<Record<string, string>>,
        now: number,
      ): readonly string[] => {
        const known = new Map(
          sql
            .run(
              `SELECT digest, number FROM mapped WHERE digest IN (SELECT value FROM json_each(?))`,
              JSON.stringify(Object.values(files)),
            )
            .map((row) => [Column.text(row, 'digest'), Column.number(row, 'number')]),
        )
        const its = Object.entries(files).flatMap(([file, digest]) => {
          const number = known.get(digest)
          return number === undefined ? [] : [[file, number] as const]
        })
        belongTo(version, Object.fromEntries(its), now)
        return Object.keys(files).filter((file) => !known.has(`${files[file]}`))
      },

      /** Keeps the source map of a packed file, in the place of what this version had for it. */
      keep: (version: string, file: string, { digest, blocks }: MapOfFile, now: number): void => {
        const [kept] = sql.run(`SELECT number FROM mapped WHERE digest = ?`, digest)
        const number = kept === undefined ? add({ digest, blocks }) : Column.number(kept, 'number')
        belongTo(version, { [file]: number }, now)
      },

      /** Keeps so many blocks, and lets go of the versions that were handed over before all others. */
      keepBlocks: (most: number): void => {
        for (;;) {
          const total = onlyRow(
            sql.run(`SELECT coalesce(sum(blocks), 0) AS all_of_them FROM mapped`),
          )
          const [oldest, next] = sql.run(`SELECT version FROM maps ORDER BY put LIMIT 2`)
          const isAlone = oldest === undefined || next === undefined
          if (isAlone || Column.number(total, 'all_of_them') <= most) return

          sql.run(`DELETE FROM maps WHERE version = ?`, Column.text(oldest, 'version'))
          dropUnused()
        }
      },

      /** Counts where an error of a problem arose. */
      add: (
        { problem, spot, times }: Met & { readonly spot: Spot },
        version: string,
        now: number,
      ): void => {
        sql.run(
          `INSERT INTO spots (problem, version, file, line, came, last) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT DO UPDATE SET came = came + excluded.came, last = excluded.last`,
          problem,
          version,
          spot.file,
          spot.line,
          times,
          now,
        )
      },

      /** Where the errors of a problem arose, the most common first. */
      of: (problem: number): readonly SpotOfErrors[] =>
        sql
          .run(
            `SELECT file, line, version, came FROM spots WHERE problem = ?
            ORDER BY came DESC, last DESC, file, line LIMIT ${MOST}`,
            problem,
          )
          .map((row) => ({
            file: Column.text(row, 'file'),
            line: Column.number(row, 'line'),
            version: Column.text(row, 'version'),
            errors: Column.number(row, 'came'),
          })),

      /** Forgets the spots that had no error since a moment, and the maps of versions that told nothing. */
      forget: (until: number): void => {
        sql.run(`DELETE FROM spots WHERE last <= ?`, until)
        sql.run(
          `DELETE FROM maps WHERE put <= ?1 AND NOT EXISTS (
            SELECT 1 FROM versions WHERE name = version AND heard > ?1)`,
          until,
        )
        dropUnused()
      },

      /** The moment of the oldest thing that is to be forgotten one day, or null without any. */
      oldest: (): number | null => {
        const [row] = sql.run(
          `SELECT at FROM (SELECT min(last) AS at FROM spots
            UNION ALL SELECT min(max(put, coalesce(heard, 0))) FROM maps
              LEFT JOIN (SELECT name, max(heard) AS heard FROM versions GROUP BY name)
                ON name = version)
          WHERE at IS NOT NULL ORDER BY at LIMIT 1`,
        )
        return row === undefined ? null : Column.number(row, 'at')
      },
    }
  },
} as const
