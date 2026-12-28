import { SourceMap, type Block, type PackedSpot, type Spot } from '@reflex/spots'
import { Column, type Sql } from './sql.ts'

/** How many spots of a problem are told. */
const MOST = 10

/** Where errors of a problem arose in a version, and how many. */
export type SpotOfErrors = Spot & { readonly version: string; readonly errors: number }

type Met = { readonly problem: number; readonly times: number }

const isBlock = (value: object): value is Block => 'files' in value && 'runs' in value

/** Where errors arose in the makers' own code: docs/specs/007-problems/spots.md. */
export const Spots = {
  in: (sql: Sql) => {
    const lookUp = (version: string, { file, line, column }: PackedSpot): Spot | null => {
      const [row] = sql.run(
        `SELECT block FROM maps WHERE version = ? AND file = ? AND (line, column) <= (?, ?)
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

    return {
      /** The first in the makers' own code, or else the first of all, or null when no map tells it. */
      find,

      /** The versions of which something is kept. */
      versions: (): readonly string[] =>
        sql.run(`SELECT DISTINCT version FROM maps`).map((row) => Column.text(row, 'version')),

      /** Whether something of a version came from this file. */
      isIn: (version: string, file: string): boolean =>
        sql.run(
          `SELECT 1 FROM maps, json_each(block, '$.files') WHERE version = ? AND value = ? LIMIT 1`,
          version,
          file,
        ).length > 0,

      hasMapsOf: (version: string): boolean =>
        sql.run(`SELECT 1 FROM maps WHERE version = ? LIMIT 1`, version).length > 0,

      /** Keeps those of so many versions, and lets go of the ones that were handed over before them. */
      keepVersions: (most: number): void => {
        sql.run(
          `DELETE FROM maps WHERE version IN
            (SELECT version FROM maps GROUP BY version ORDER BY max(put) DESC LIMIT -1 OFFSET ?)`,
          most,
        )
      },

      /** Keeps what the makers hand over of a packed file, in the place of what was there. */
      keep: (version: string, file: string, blocks: readonly Block[], now: number): void => {
        sql.run(`DELETE FROM maps WHERE version = ? AND file = ?`, version, file)
        for (const block of blocks) {
          sql.run(
            `INSERT INTO maps (version, file, line, column, block, put) VALUES (?, ?, ?, ?, ?, ?)`,
            version,
            file,
            block.line,
            block.column,
            JSON.stringify(block),
            now,
          )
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
