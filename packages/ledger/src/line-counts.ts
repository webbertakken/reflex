import { Level } from '@reflex/lines'
import { levelIn } from './level-in.ts'
import { Column, type Row, type Sql, type Value } from './sql.ts'

const MINUTE = 60_000
const QUARTER = 15 * MINUTE
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** So long ago a silence still tells how long the next one may be. */
const A_WEEK = 7 * DAY

/** After so many silences the next is longer than all of them less than once in 20 times. */
const SILENCES = 20

/** The name of all sources together, for none has this number. */
const EVERY_SOURCE = 0

/** From how long a time on whole hours are exact enough. */
const LONG = 48 * HOUR

/** Which counts are meant. What is empty does not matter. */
export type CountsAsked = {
  readonly since: number
  readonly until: number
  readonly levels: readonly Level[]
  /** By their numbers. */
  readonly sources: readonly number[]
  readonly notSources: readonly number[]
}

export type ByLevel = Readonly<Record<Level, number>>

type LineCounted = {
  readonly at: number
  readonly source: number
  readonly level: Level
  readonly faultNumber: number
}

/** The same counts, by a longer and a longer time, so that a long one is not read by the minute. */
const TABLES = [
  ['line_minutes', MINUTE],
  ['line_quarters', QUARTER],
  ['line_hours', HOUR],
] as const

const grainOf = ({ since, until }: CountsAsked): (typeof TABLES)[number] => {
  const [byMinute, byQuarter, byHour] = TABLES
  if (until - since > LONG) return byHour
  const isWhole = since % QUARTER === 0 && until % QUARTER === 0
  return isWhole && until - since >= DAY ? byQuarter : byMinute
}

const among = (
  column: string,
  numbers: readonly number[],
  not = '',
): readonly [string, ...Value[]][] =>
  numbers.length === 0
    ? []
    : [[`${column} ${not} IN (SELECT value FROM json_each(?))`, JSON.stringify(numbers)]]

const where = (asked: CountsAsked): readonly [string, readonly Value[]] => {
  const [, grain] = grainOf(asked)
  const conditions: readonly (readonly [string, ...Value[]])[] = [
    ['at >= ? AND at < ?', asked.since - (asked.since % grain), asked.until],
    ...among('level', asked.levels.map(Level.rank)),
    ...among('source', asked.sources),
    ...among('source', asked.notSources, 'NOT'),
  ]
  return [
    conditions.map(([condition]) => condition).join(' AND '),
    conditions.flatMap(([, ...values]) => values),
  ]
}

const levelsIn = (rows: readonly Row[]): ByLevel => {
  const counts = new Map(
    rows.map((row) => [Column.number(row, 'level'), Column.number(row, 'came')]),
  )
  const [debug = 0, info = 0, warn = 0, error = 0] = Level.all.map((_, rank) => counts.get(rank))
  return { debug, info, warn, error }
}

/** How many lines came, kept or not, so that no line has to be read to know it. */
export const LineCounts = {
  sum: (all: readonly ByLevel[]): ByLevel => {
    const of = (level: Level): number => all.reduce((sum, counts) => sum + counts[level], 0)
    return { debug: of('debug'), info: of('info'), warn: of('warn'), error: of('error') }
  },

  in: (sql: Sql) => ({
    add: (lines: readonly LineCounted[]): void => {
      for (const [table, grain] of TABLES) {
        const counts = Map.groupBy(lines, ({ at, source, level, faultNumber }) =>
          [at - (at % grain), source, Level.rank(level), faultNumber].join(','),
        )
        sql.run(
          `INSERT INTO ${table} (at, source, level, fault, came)
          SELECT value ->> 0, value ->> 1, value ->> 2, value ->> 3, value ->> 4 FROM json_each(?)
          WHERE true ON CONFLICT DO UPDATE SET came = came + excluded.came`,
          `[${[...counts].map(([key, { length }]) => `[${key},${length}]`).join(',')}]`,
        )
      }
    },

    /** By stretches of time that are as long as each other, from the first on. */
    strip: (asked: CountsAsked, stretch: number, many: number): readonly ByLevel[] => {
      const [table] = grainOf(asked)
      const [condition, values] = where(asked)
      const rows = sql.run(
        `SELECT max(0, CAST((at - ?) / ? AS INTEGER)) AS nth, level, sum(came) AS came FROM ${table}
        WHERE ${condition} GROUP BY nth, level`,
        asked.since,
        stretch,
        ...values,
      )
      const byNth = Map.groupBy(rows, (row) => Column.number(row, 'nth'))
      return Array.from({ length: many }, (_, nth) => levelsIn(byNth.get(nth) ?? []))
    },

    byLevel: (asked: CountsAsked): ByLevel => {
      const [table] = grainOf(asked)
      const [condition, values] = where(asked)
      return levelsIn(
        sql.run(
          `SELECT level, sum(came) AS came FROM ${table} WHERE ${condition} GROUP BY level`,
          ...values,
        ),
      )
    },

    bySource: (asked: CountsAsked): ReadonlyMap<number, number> => {
      const [table] = grainOf(asked)
      const [condition, values] = where(asked)
      return new Map(
        sql
          .run(
            `SELECT source, sum(came) AS came FROM ${table} WHERE ${condition} GROUP BY source`,
            ...values,
          )
          .map((row) => [Column.number(row, 'source'), Column.number(row, 'came')]),
      )
    },

    /**
     * How long each source was silent at most in the last week, and all of them together, by its number.
     * One that was silent too seldom to know is not there.
     */
    longestSilences: (
      now: number,
    ): { readonly ofAll: number | null; readonly of: ReadonlyMap<number, number> } => {
      const rows = sql.run(
        `WITH wrote AS (SELECT DISTINCT source, at FROM line_quarters WHERE at >= ?),
        every AS (SELECT source, at FROM wrote UNION SELECT ${EVERY_SOURCE}, at FROM wrote),
        silences AS (
          SELECT source, at - lag(at) OVER (PARTITION BY source ORDER BY at) AS silence FROM every
        )
        SELECT source, max(silence) AS longest FROM silences
        GROUP BY source HAVING count(silence) >= ${SILENCES}`,
        now - A_WEEK,
      )
      // A line at the start of one quarter and one at the end of the next are nearly two apart.
      const of = new Map(
        rows.map((row) => [Column.number(row, 'source'), Column.number(row, 'longest') + QUARTER]),
      )
      return { ofAll: of.get(EVERY_SOURCE) ?? null, of }
    },

    /** A statement that gives each fault with how many lines it has, for whoever joins it. */
    byFault: (asked: CountsAsked): readonly [string, readonly Value[]] => {
      const [table] = grainOf(asked)
      const [condition, values] = where(asked)
      return [
        `SELECT fault, sum(came) AS came FROM ${table} WHERE ${condition} AND fault > 0 GROUP BY fault`,
        values,
      ]
    },

    /** Of these faults, each count with its source, its level and its stretch of time. */
    ofFaults: (faults: readonly number[], asked: CountsAsked, stretch: number) => {
      const [table] = grainOf(asked)
      const [condition, values] = where(asked)
      return sql
        .run(
          `SELECT fault, source, level, max(0, CAST((at - ?) / ? AS INTEGER)) AS nth, sum(came) AS came FROM ${table}
          WHERE fault IN (SELECT value FROM json_each(?)) AND ${condition} GROUP BY fault, source, level, nth`,
          asked.since,
          stretch,
          JSON.stringify(faults),
          ...values,
        )
        .map((row) => ({
          fault: Column.number(row, 'fault'),
          source: Column.number(row, 'source'),
          level: levelIn(row),
          nth: Column.number(row, 'nth'),
          came: Column.number(row, 'came'),
        }))
    },

    forget: (until: number): void => {
      for (const [table] of TABLES) sql.run(`DELETE FROM ${table} WHERE at < ?`, until)
    },
  }),
} as const
