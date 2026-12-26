import type { LogLine } from '@reflex/messages'
import { Column, type Row, type Sql, type Value } from './sql.ts'

const SECOND = 1000
const DAY = 86_400 * SECOND

/** How many lines of one second can be told apart. */
const IN_A_SECOND = 1_000_000

type Level = LogLine['level']

/** Each graver than the one before. */
const LEVELS = ['debug', 'info', 'warn', 'error'] as const satisfies readonly Level[]

const atLeast = (level: Level): string =>
  `level IN ('${LEVELS.slice(LEVELS.indexOf(level)).join("', '")}')`

/** Few lines are, so they have an index of their own. */
const IS_GRAVE = atLeast('warn')

/** Which lines to show. What is null does not matter. */
export type LogQuestion = {
  /** Written at this moment or later. */
  readonly since: number | null
  /** Written before this moment. */
  readonly until: number | null
  /** At least as grave as this. */
  readonly level: Level
  /** What wrote them. */
  readonly from: string | null
  /** What stands in them, whatever its capitals. */
  readonly words: string | null
  /** The end of the page before this one, as that page told it. */
  readonly olderThan: number | null
  readonly most: number
}

export type LogPage = {
  /** In the order in which they were written. */
  readonly lines: readonly LogLine[]
  /** What to ask for the page before this one, or null when this is the first. */
  readonly olderThan: number | null
}

/**
 * A line is numbered by its second, and by its place in it. So the numbers stand in the order of
 * time, and any stretch of time is a stretch of numbers.
 */
const firstNumberOf = (at: number): number => Math.floor(at / SECOND) * IN_A_SECOND

const dayOf = (number: number): number => Math.floor(number / ((DAY / SECOND) * IN_A_SECOND))

const lineIn = (row: Row): LogLine => ({
  at: Column.number(row, 'at'),
  level: Column.oneOf(row, 'level', LEVELS),
  from: Column.text(row, 'source'),
  line: Column.text(row, 'line'),
})

/** Every day has tables of its own, so that a day is forgotten whole: with its index, in one go. */
const tablesOf = (day: number): readonly string[] => [
  `CREATE TABLE lines_${day} (
    number INTEGER PRIMARY KEY,
    at INTEGER NOT NULL,
    level TEXT NOT NULL,
    source TEXT NOT NULL,
    line TEXT NOT NULL
  )`,
  `CREATE INDEX sources_${day} ON lines_${day} (source)`,
  `CREATE INDEX grave_${day} ON lines_${day} (number) WHERE ${IS_GRAVE}`,
  `CREATE VIRTUAL TABLE words_${day} USING fts5(
    line, content = 'lines_${day}', content_rowid = 'number', tokenize = 'trigram', detail = none
  )`,
  `CREATE TRIGGER index_${day} AFTER INSERT ON lines_${day} BEGIN
    INSERT INTO words_${day} (rowid, line) VALUES (new.number, new.line);
  END`,
]

/** Whole log lines, which only a Reflex at home keeps: docs/adr/0011-whole-logs-stay-at-home.md. */
export const Logs = {
  in: (sql: Sql) => {
    /** The days that have lines, the newest first. */
    const days = (): number[] =>
      sql
        .run(
          `SELECT CAST(substr(name, 7) AS INTEGER) AS day FROM sqlite_master
          WHERE type = 'table' AND name GLOB 'lines_[0-9]*' ORDER BY day DESC`,
        )
        .map((row) => Column.number(row, 'day'))

    const addTo = (day: number, lines: readonly LogLine[]): void => {
      if (!days().includes(day)) for (const table of tablesOf(day)) sql.run(table)

      sql.run(
        `INSERT INTO lines_${day} (number, at, level, source, line)
        SELECT first + row_number() OVER (PARTITION BY first ORDER BY key) - 1
          + coalesce((SELECT max(number) + 1 - first FROM lines_${day}
              WHERE number >= first AND number < first + ${IN_A_SECOND}), 0),
          at, level, source, line
        FROM (SELECT key, value ->> 0 AS first, value ->> 1 AS at, value ->> 2 AS level,
          value ->> 3 AS source, value ->> 4 AS line FROM json_each(?))`,
        JSON.stringify(
          lines.map(({ at, level, from, line }) => [firstNumberOf(at), at, level, from, line]),
        ),
      )
    }
    /** The newest of a day's lines that are asked for, before a number. */
    const newestOf = (
      day: number,
      asked: LogQuestion,
      before: number,
      most: number,
    ): readonly Row[] => {
      const { since, until, level, from, words } = asked
      const [lines, number] =
        words === null
          ? [`lines_${day} AS l`, 'l.number']
          : [`words_${day} AS w JOIN lines_${day} AS l ON l.number = w.rowid`, 'w.rowid']
      const conditions: readonly (readonly [string, ...Value[]])[] = [
        [`${number} < ?`, before],
        ...(since === null
          ? []
          : [[`${number} >= ? AND at >= ?`, firstNumberOf(since), since] as const]),
        ...(until === null ? [] : [['at < ?', until] as const]),
        ...(level === 'warn' || level === 'error' ? [[IS_GRAVE] as const] : []),
        [atLeast(level)],
        ...(from === null ? [] : [['source = ?', from] as const]),
        // The index takes _ and % for any letter, so each line it finds is looked at once more.
        ...(words === null
          ? []
          : [
              [
                'w.line LIKE ? AND instr(lower(l.line), lower(?)) > 0',
                `%${words}%`,
                words,
              ] as const,
            ]),
      ]

      return sql.run(
        `SELECT l.* FROM ${lines} WHERE ${conditions.map(([condition]) => condition).join(' AND ')}
        ORDER BY ${number} DESC LIMIT ?`,
        ...conditions.flatMap(([, ...values]) => values),
        most,
      )
    }

    return {
      add: (lines: readonly LogLine[]): void => {
        for (const [day, ofDay] of Map.groupBy(lines, ({ at }) => dayOf(firstNumberOf(at)))) {
          addTo(day, ofDay)
        }
      },

      /** One page of the lines that are asked for: the newest that there are. */
      find: (asked: LogQuestion): LogPage => {
        const { since, until, olderThan, most } = asked
        const end = until === null ? Number.MAX_SAFE_INTEGER : firstNumberOf(until) + IN_A_SECOND
        const before = Math.min(end, olderThan ?? end)
        const [first, last] = [dayOf(firstNumberOf(since ?? 0)), dayOf(before)]

        const found = days()
          .filter((day) => day >= first && day <= last)
          .reduce<readonly Row[]>(
            (rows, day) =>
              rows.length > most
                ? rows
                : [...rows, ...newestOf(day, asked, before, most + 1 - rows.length)],
            [],
          )
        const page = found.slice(0, most)
        const oldest = page.at(-1)
        return {
          lines: page
            .toReversed()
            .map(lineIn)
            .toSorted((one, other) => one.at - other.at),
          olderThan:
            found.length > most && oldest !== undefined ? Column.number(oldest, 'number') : null,
        }
      },

      /** Forgets every day that began at this moment or before it. */
      forget: (until: number): void => {
        for (const day of days().filter((one) => one * DAY <= until)) {
          sql.run(`DROP TABLE words_${day}`)
          sql.run(`DROP TABLE lines_${day}`)
        }
      },

      /** When the oldest day began that is still kept, or null without any. */
      oldest: (): number | null => {
        const day = days().at(-1)
        return day === undefined ? null : day * DAY
      },
    }
  },
} as const
