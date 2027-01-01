import type { Cause, Place } from '@reflex/messages'
import type { InHour } from './course-of-moments.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

const HOUR = 3_600_000

/** How often something was done, by who did it. */
export type ByCause = { readonly [cause in Cause]: number }

/** From the one moment on, and before the other. */
export type Span = { readonly from: number; readonly to: number }

const eachCause = (counted: (cause: Cause) => number): ByCause => ({
  person: counted('person'),
  pipeline: counted('pipeline'),
  agent: counted('agent'),
  test: counted('test'),
})

/** What a row counts, in a column for each who did it. */
export const countsIn = (row: Row): ByCause => eachCause((cause) => Column.number(row, cause))

/** As many by this one, and none by the others, in the order in which the tables have them. */
export const byCause = (by: Cause, count: number): readonly number[] =>
  Object.values(eachCause((cause) => (cause === by ? count : 0)))

type Run = {
  readonly place: Place
  readonly version: string
  readonly by: Cause
  readonly runs: number
}

/** When a project told something, where what only a test did is no word of the project. */
export type Heard = {
  /** When the last message came that no test sent, or null before the first. */
  readonly lastMessage: number | null
  /** When the last test told something, where nothing else ever did. */
  readonly onlyChecked?: number | undefined
}

/** So many by themselves, unlike those of a test. */
const itselfIn = (table: string): string => `${table}.person + ${table}.pipeline + ${table}.agent`

/** The newest stretches of all, which are found without reading the others. */
const NEWEST = `AND runs.began = heard WHERE heard > (SELECT max(heard) FROM versions) - ${HOUR}`

/** In a stretch in which only tests ran, nothing else grew. */
const BY_ITSELF = `NOT EXISTS (
  SELECT 1 FROM (SELECT 1) LEFT JOIN runs AS older ON older.place = runs.place
    AND older.version = runs.version AND older.began = (SELECT max(began) FROM runs AS one
      WHERE one.place = runs.place AND one.version = runs.version AND one.began < runs.began)
  WHERE runs.test > coalesce(older.test, 0)
    AND ${itselfIn('runs')} = coalesce(${itselfIn('older')}, 0))`

/** When the last message of these stretches came, or null of none. */
const lastIn = (sql: Sql, which: string): number | null =>
  Column.orNull(
    onlyRow(
      sql.run(`SELECT max(runs.last) AS last FROM versions CROSS JOIN runs
        ON runs.place = versions.place AND runs.version = name ${which}`),
    ),
    'last',
  )

export const Runs = {
  in: (sql: Sql) => ({
    /** Adds to the totals of a version. When a clock was put back, that is still to its newest. */
    add: ({ place, version, by, runs }: Run, began: number, now: number): void => {
      sql.run(
        `INSERT INTO runs (place, version, began, last, person, pipeline, agent, test)
        SELECT ?1, ?2, max(?3, coalesce(max(began), 0)), ?4,
          coalesce(max(person), 0) + ?5, coalesce(max(pipeline), 0) + ?6,
          coalesce(max(agent), 0) + ?7, coalesce(max(test), 0) + ?8
        FROM (SELECT * FROM runs WHERE place = ?1 AND version = ?2 ORDER BY began DESC LIMIT 1)
        WHERE true
        ON CONFLICT DO UPDATE SET last = excluded.last, person = excluded.person,
          pipeline = excluded.pipeline, agent = excluded.agent, test = excluded.test`,
        place,
        version,
        began,
        now,
        ...byCause(by, runs),
      )
    },

    heard: (): Heard => {
      const last = lastIn(sql, NEWEST)
      const lastMessage =
        last && (lastIn(sql, `${NEWEST} AND ${BY_ITSELF}`) ?? lastIn(sql, `WHERE ${BY_ITSELF}`))
      return { lastMessage, ...(lastMessage === null && last !== null && { onlyChecked: last }) }
    },

    /** How often people ran it in a place in each hour since a moment, all versions together. */
    byPeopleSince: (place: Place, from: number): readonly InHour[] =>
      sql
        .run(
          `SELECT began, sum(count) AS count FROM (SELECT began, person - coalesce(
              lag(person) OVER (PARTITION BY version ORDER BY began),
              (SELECT person FROM runs AS older WHERE older.place = ?1 AND older.version = runs.version
                AND older.began < ?2 ORDER BY older.began DESC LIMIT 1), 0) AS count
            FROM versions JOIN runs ON runs.place = versions.place AND version = name AND began >= ?2
            WHERE versions.place = ?1 AND heard >= ?2) GROUP BY began HAVING sum(count) > 0`,
          place,
          from,
        )
        .map((row) => ({ began: Column.number(row, 'began'), count: Column.number(row, 'count') })),

    /** How often all versions in a place ran, by the hour. */
    during: (place: Place, { from, to }: Span): ByCause => {
      // A version that nobody ran since has the same totals at both ends.
      const totalsBefore = (moment: number): ByCause =>
        sql
          .run(
            `SELECT person, pipeline, agent, test FROM versions JOIN runs
              ON runs.place = versions.place AND version = name AND began =
                (SELECT max(began) FROM runs WHERE place = ?1 AND version = name AND began < ?2)
            WHERE versions.place = ?1 AND heard >= ?3`,
            place,
            moment,
            from,
          )
          .map(countsIn)
          .reduce(
            (sum, totals) => eachCause((cause) => sum[cause] + totals[cause]),
            eachCause(() => 0),
          )

      const [before, after] = [totalsBefore(from), totalsBefore(to)]
      return eachCause((cause) => after[cause] - before[cause])
    },
  }),
} as const
