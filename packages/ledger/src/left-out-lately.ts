import { Day } from '@reflex/counting'
import { LeftOut, type Message, type Place } from '@reflex/messages'
import { Column, onlyRow, type Sql } from './sql.ts'

/** For how many days it is told after it came (default). */
const DAYS = 7

/** What was left out for the same kind of word, beside the same known ones. */
export type LeftOutAlike = Pick<LeftOut, 'kind' | 'beside'> & {
  readonly count: number
  /** When the last one came, and from where. */
  readonly last: number
  readonly place: Place
  readonly version: string
}

/** What was left out of the messages of a project: docs/specs/009-sending/messages.md, "What is left out". */
export type LeftOutLately = {
  readonly all: number
  readonly days: number
  readonly last: number
  /** That which came most is first. */
  readonly alike: readonly LeftOutAlike[]
}

const PLACES: readonly Place[] = ['machine', 'browser', 'server']

const isWords = (value: object): value is readonly string[] =>
  Array.isArray(value) && value.every((word) => typeof word === 'string')

/**
 * It never knows the word itself, so of all that differs in that alone there is one row a day, and
 * nobody can fill it with more than the vocabulary has.
 */
export const LeftOutLately = {
  in: (sql: Sql) => ({
    add: (
      leftOut: readonly LeftOut[],
      { place, version }: Pick<Message, 'place' | 'version'>,
      now: number,
    ): void => {
      for (const { kind, beside, times } of leftOut) {
        sql.run(
          `INSERT INTO left_out (kind, beside, day, count, last, place, version)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT DO UPDATE SET count = count + excluded.count, last = excluded.last,
            place = excluded.place, version = excluded.version`,
          kind,
          JSON.stringify(beside),
          Day.of(new Date(now)),
          times,
          now,
          place,
          version,
        )
      }
    },

    /** Null when all that came was on a list. */
    of: (now: number): LeftOutLately | null => {
      const alike = sql
        .run(
          // The place and the version are those of the row with the last one.
          `SELECT kind, beside, sum(count) AS count, max(last) AS last, place, version
          FROM left_out WHERE day > ? GROUP BY kind, beside ORDER BY count DESC, last DESC`,
          Day.of(new Date(now)) - DAYS,
        )
        .map((row) => ({
          kind: Column.oneOf(row, 'kind', LeftOut.kinds),
          beside: Column.json(row, 'beside', isWords),
          count: Column.number(row, 'count'),
          last: Column.number(row, 'last'),
          place: Column.oneOf(row, 'place', PLACES),
          version: Column.text(row, 'version'),
        }))
      if (alike.length === 0) return null
      return {
        all: alike.reduce((sum, { count }) => sum + count, 0),
        days: DAYS,
        last: Math.max(...alike.map(({ last }) => last)),
        alike,
      }
    },

    forget: (until: number): void => {
      sql.run(`DELETE FROM left_out WHERE last <= ?`, until)
    },

    oldest: (): number | null =>
      Column.orNull(onlyRow(sql.run(`SELECT min(last) AS last FROM left_out`)), 'last'),
  }),
} as const
