import type { Place, ToldError, Vocabulary } from '@reflex/messages'
import { KnownSentence, type InVersion } from '@reflex/problems'
import { Spots, type SpotOfErrors } from './spots.ts'
import { Column, onlyRow, type Sql } from './sql.ts'

/** What an unknown error says, and the version of a platform that nobody told. */
const NOTHING = ''

export type RanOn = {
  readonly platform: string
  readonly version: string | null
  readonly errors: number
}

/** A page of a site, as its vocabulary has it, and how many errors came there. */
export type PageOfErrors = { readonly page: string; readonly errors: number }

/** All that is known of a problem. */
export type ProblemKept = {
  readonly number: number
  readonly place: Place
  readonly step: string
  /** Null for an unknown error. */
  readonly sentence: KnownSentence | null
  /** When its first error came. */
  readonly first: number
  /** Whether a person chose not to have it repaired. */
  readonly onlyCounted: boolean
  readonly errors: number
  /** How it fared since then in every version that spoke, in the order in which they came out. */
  readonly versions: readonly InVersion[]
  /** What it ran on, the most common first. */
  readonly ranOn: readonly RanOn[]
  /** Where in the makers' own code it arose, the most common first. */
  readonly spots: readonly SpotOfErrors[]
  /** The pages of a site on which its errors came, the most common first. */
  readonly pages: readonly PageOfErrors[]
}

/** An error of a message, by the number of its problem, which is new when this is its first. */
export type MetError = {
  readonly problem: number
  readonly isNew: boolean
  readonly sentence: KnownSentence | null
  readonly on: ToldError['on']
  readonly page: string | null
  readonly at: NonNullable<ToldError['at']>
}

type Since = Pick<ProblemKept, 'number' | 'place' | 'first'>

const PLACES = ['machine', 'browser', 'server'] as const satisfies readonly Place[]

/** The errors of a message as far as each is one of a run: a run tells the same problem once. */
const oncePerRun = (place: Place, errors: readonly ToldError[]): readonly ToldError[] =>
  place === 'server'
    ? errors
    : [
        ...new Map(
          errors.map((error) => [JSON.stringify([error.step, error.words]), error]),
        ).values(),
      ]

export const Problems = {
  in: (sql: Sql, { sentences }: Pick<Vocabulary, 'sentences'>) => {
    /** A sentence that the vocabulary no longer has is still what the error said. */
    const sentenceOf = (words: string): KnownSentence | null =>
      words === NOTHING ? null : (KnownSentence.of(words, sentences) ?? { words, owner: 'product' })

    const versionsSince = ({ number, place, first }: Since): InVersion[] =>
      sql
        .run(
          `SELECT name, came_out,
            coalesce((SELECT came FROM errors WHERE problem = ?1 AND version = name
              ORDER BY began DESC LIMIT 1), 0) AS errors,
            coalesce((SELECT person + pipeline + agent FROM runs
              WHERE runs.place = ?2 AND version = name ORDER BY began DESC LIMIT 1), 0)
            - coalesce((SELECT person + pipeline + agent FROM runs
              WHERE runs.place = ?2 AND version = name AND began < ?3
              ORDER BY began DESC LIMIT 1), 0) AS runs
          FROM versions WHERE versions.place = ?2 AND heard >= ?3 ORDER BY came_out, name`,
          number,
          place,
          first,
        )
        .map((row) => ({
          version: { name: Column.text(row, 'name'), cameOut: Column.number(row, 'came_out') },
          errors: Column.number(row, 'errors'),
          runs: Column.number(row, 'runs'),
        }))

    const spots = Spots.in(sql)

    const ranOn = (number: number): RanOn[] =>
      sql
        .run(
          `SELECT platform, version, came FROM ran_on WHERE problem = ?
          ORDER BY came DESC, platform, version`,
          number,
        )
        .map((row) => ({
          platform: Column.text(row, 'platform'),
          version: Column.text(row, 'version') || null,
          errors: Column.number(row, 'came'),
        }))

    const pages = (number: number): PageOfErrors[] =>
      sql
        .run(
          `SELECT page, came FROM seen_on WHERE problem = ? ORDER BY came DESC, last DESC, page`,
          number,
        )
        .map((row) => ({ page: Column.text(row, 'page'), errors: Column.number(row, 'came') }))

    const find = (number: number): ProblemKept | null => {
      const [row] = sql.run(`SELECT * FROM problems WHERE number = ?`, number)
      if (row === undefined) return null

      const place = Column.oneOf(row, 'place', PLACES)
      const first = Column.number(row, 'first')
      const versions = versionsSince({ number, place, first })
      return {
        number,
        place,
        step: Column.text(row, 'step'),
        sentence: sentenceOf(Column.text(row, 'words')),
        first,
        onlyCounted: Column.orNull(row, 'only_counted') !== null,
        errors: versions.reduce((sum, { errors }) => sum + errors, 0),
        versions,
        ranOn: ranOn(number),
        spots: spots.of(number),
        pages: pages(number),
      }
    }

    return {
      find,
      sentenceOf,

      /** A problem that the ledger itself knows of. */
      get: (number: number): ProblemKept => {
        const problem = find(number)
        if (problem === null) throw new Error(`problem ${number} is gone`)
        return problem
      },

      /** The errors of a message, each as the number of its problem; a new one begins here. */
      meet: (place: Place, errors: readonly ToldError[], now: number): MetError[] =>
        oncePerRun(place, errors).map(({ step, words = NOTHING, on, page = null, at = [] }) => {
          const known = sql.run(
            `SELECT number FROM problems WHERE place = ? AND step = ? AND words = ?`,
            place,
            step,
            words,
          )
          const rows =
            known.length > 0
              ? known
              : sql.run(
                  `INSERT INTO problems (place, step, words, first) VALUES (?, ?, ?, ?)
                  RETURNING number`,
                  place,
                  step,
                  words,
                  now,
                )
          return {
            problem: Column.number(onlyRow(rows), 'number'),
            isNew: known.length === 0,
            sentence: sentenceOf(words),
            on,
            page,
            at,
          }
        }),

      /** When the newest problem of a place began. */
      newest: (place: Place): number =>
        Column.number(
          onlyRow(
            sql.run(`SELECT coalesce(max(first), 0) AS first FROM problems WHERE place = ?`, place),
          ),
          'first',
        ),

      /** Adds an error to the total of its problem in a version, to what that ran on and to its page. */
      add: ({ problem, on, page }: MetError, version: string, began: number, now: number): void => {
        sql.run(
          `INSERT INTO errors (problem, version, began, came)
          SELECT ?1, ?2, max(?3, coalesce(max(began), 0)), coalesce(max(came), 0) + 1
          FROM (SELECT * FROM errors WHERE problem = ?1 AND version = ?2
            ORDER BY began DESC LIMIT 1)
          WHERE true
          ON CONFLICT DO UPDATE SET came = excluded.came`,
          problem,
          version,
          began,
        )
        for (const [platform, itsVersion] of Object.entries(on)) {
          sql.run(
            `INSERT INTO ran_on (problem, platform, version, came, last) VALUES (?, ?, ?, 1, ?)
            ON CONFLICT DO UPDATE SET came = came + 1, last = excluded.last`,
            problem,
            platform,
            itsVersion ?? NOTHING,
            now,
          )
        }
        if (page !== null) {
          sql.run(
            `INSERT INTO seen_on (problem, page, came, last) VALUES (?, ?, 1, ?)
            ON CONFLICT DO UPDATE SET came = came + 1, last = excluded.last`,
            problem,
            page,
            now,
          )
        }
      },

      /** Since when a problem is only counted, by what a person chose, or null when it is not. */
      onlyCount: (number: number, since: number | null): void => {
        sql.run(`UPDATE problems SET only_counted = ? WHERE number = ?`, since, number)
      },

      /** What the errors since a moment said that no error said before. */
      cameSince: (moment: number): (KnownSentence | null)[] =>
        sql
          .run(`SELECT words FROM problems WHERE first >= ?`, moment)
          .map((row) => sentenceOf(Column.text(row, 'words'))),

      /** Forgets when errors came, what they ran on and on which pages, up to a moment; how many there were stays. */
      forget: (until: number): void => {
        sql.run(
          `INSERT INTO errors (problem, version, began, came)
          SELECT problem, version, 0, max(came) FROM errors WHERE began BETWEEN 1 AND ?
          GROUP BY problem, version
          ON CONFLICT DO UPDATE SET came = excluded.came`,
          until,
        )
        sql.run(`DELETE FROM errors WHERE began BETWEEN 1 AND ?`, until)
        sql.run(`DELETE FROM ran_on WHERE last <= ?`, until)
        sql.run(`DELETE FROM seen_on WHERE last <= ?`, until)
      },

      /** The moment of the oldest thing that is to be forgotten one day, or null without any. */
      oldest: (): number | null => {
        const [row] = sql.run(
          `SELECT at FROM (SELECT min(began) AS at FROM errors WHERE began > 0
            UNION ALL SELECT min(last) FROM ran_on
            UNION ALL SELECT min(last) FROM seen_on)
          WHERE at IS NOT NULL ORDER BY at LIMIT 1`,
        )
        return row === undefined ? null : Column.number(row, 'at')
      },
    }
  },
} as const
