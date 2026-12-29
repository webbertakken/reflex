import { CodeAround, Level, type ReadLine } from '@reflex/lines'
import { levelIn } from './level-in.ts'
import { LineCode } from './line-code.ts'
import { Column, type Row, type Sql, type Value } from './sql.ts'
import { WordsIndex } from './words-index.ts'

const SECOND = 1000
const DAY = 86_400 * SECOND

/** How many lines of one second can be told apart. */
const IN_A_SECOND = 1_000_000

const IN_A_DAY = (DAY / SECOND) * IN_A_SECOND

/** Few lines are this, so they have an index of their own. An index is used only for what is asked in its own words. */
const IS_GRAVE = 'level >= 2'
const IS_DEBUG = 'level = 0'

/** A name that no field can have, for a part is asked for as a field is. */
export const PART = 'part'

/** A value that lines have to have, or must not have. */
export type FieldAsked = {
  /** `part`, or the name of a field. */
  readonly name: string
  readonly value: string
  readonly isLeftOut: boolean
}

/** Which lines are meant. What is empty or null does not matter. */
export type LinesAsked = {
  /** Written at this moment or later. */
  readonly since: number | null
  /** Written before this moment. */
  readonly until: number | null
  readonly levels: readonly Level[]
  /** By their numbers. */
  readonly sources: readonly number[]
  readonly notSources: readonly number[]
  readonly words: string | null
  readonly fields: readonly FieldAsked[]
}

export type LineToKeep = ReadLine & {
  readonly at: number
  readonly level: Level
  readonly source: number
  /** The number of its fault, or 0 without one. */
  readonly faultNumber: number
  /** That of its places in the code, if it came with the line. */
  readonly code: readonly CodeAround[]
}

/** A line as it is kept. */
export type LineKept = {
  readonly number: number
  readonly at: number
  readonly level: Level
  readonly source: number
  readonly fault: number
  readonly part: string | null
  readonly fieldsAt: number | null
  readonly fieldsEnd: number | null
  readonly line: string
}

type Condition = readonly [string, ...Value[]]
type Side = { readonly before: number } | { readonly after: number }

const lineIn = (row: Row): LineKept => ({
  number: Column.number(row, 'number'),
  at: Column.number(row, 'at'),
  level: levelIn(row),
  source: Column.number(row, 'source'),
  fault: Column.number(row, 'fault'),
  part: row['part'] === null ? null : Column.text(row, 'part'),
  fieldsAt: Column.orNull(row, 'fields_at'),
  fieldsEnd: Column.orNull(row, 'fields_end'),
  line: Column.text(row, 'line'),
})

/** Every day has tables of its own, so that a day is forgotten whole: with its index, in one go. */
const tablesOf = (day: number): readonly string[] => [
  `CREATE TABLE lines_${day} (
    number INTEGER PRIMARY KEY,
    at INTEGER NOT NULL,
    level INTEGER NOT NULL,
    source INTEGER NOT NULL,
    fault INTEGER NOT NULL,
    part TEXT,
    fields_at INTEGER,
    fields_end INTEGER,
    line TEXT NOT NULL,
    code TEXT
  )`,
  LineCode.tableOf(day),
  `CREATE INDEX sources_${day} ON lines_${day} (source)`,
  `CREATE INDEX grave_${day} ON lines_${day} (number) WHERE ${IS_GRAVE}`,
  `CREATE INDEX debug_${day} ON lines_${day} (number) WHERE ${IS_DEBUG}`,
  `CREATE INDEX faults_${day} ON lines_${day} (fault) WHERE fault > 0`,
  `CREATE VIRTUAL TABLE words_${day} USING fts5(
    line, content = 'lines_${day}', content_rowid = 'number', tokenize = 'trigram', detail = none
  )`,
  `CREATE TRIGGER index_${day} AFTER INSERT ON lines_${day} BEGIN
    INSERT INTO words_${day} (rowid, line) VALUES (new.number, new.line);
  END`,
]

const listed = (numbers: readonly number[]): string => JSON.stringify(numbers)

/** A field as text, whatever kind of value it has. Its name is a path, in which a quote ends it. */
const FIELD = `(CASE json_type(substr(l.line, l.fields_at + 1, l.fields_end - l.fields_at), ?1)
  WHEN 'text' THEN substr(l.line, l.fields_at + 1, l.fields_end - l.fields_at) ->> ?1
  ELSE substr(l.line, l.fields_at + 1, l.fields_end - l.fields_at) -> ?1 END)`

/** A quote ends a path in JSON, so no name can have one there. */
const withoutQuotes = (name: string): string => name.replaceAll('"', '')

const onField = ({ name, value, isLeftOut }: FieldAsked): Condition => {
  const is = isLeftOut ? 'IS NOT' : 'IS'
  if (name === PART) return [`l.part ${is} ?`, value]

  const path = `$."${withoutQuotes(name)}"`
  return [`${FIELD.replaceAll('?1', '?')} ${is} ?`, path, path, path, value]
}

const conditionsOf = (asked: LinesAsked, number: string): readonly Condition[] => {
  const { since, until, levels, sources, notSources, words, fields } = asked
  const ranks = levels.map(Level.rank)
  return [
    ...(since === null
      ? []
      : [[`${number} >= ? AND l.at >= ?`, LineDays.firstNumberOf(since), since] as const]),
    ...(until === null ? [] : [['l.at < ?', until] as const]),
    ...(ranks.length > 0 && levels.every(Level.isGrave) ? [[`l.${IS_GRAVE}`] as const] : []),
    ...(ranks.length === 1 && ranks[0] === 0 ? [[`l.${IS_DEBUG}`] as const] : []),
    ...(ranks.length === 0 || ranks.length === Level.all.length
      ? []
      : [[`+l.level IN (${ranks.join(', ')})`] as const]),
    ...(sources.length === 0
      ? []
      : [
          [
            `${sources.length === 1 ? 'l.source =' : '+l.source IN'} (SELECT value FROM json_each(?))`,
            listed(sources),
          ] as const,
        ]),
    ...(notSources.length === 0
      ? []
      : [['+l.source NOT IN (SELECT value FROM json_each(?))', listed(notSources)] as const]),
    ...fields.map(onField),
    // The index knows only which letters stand together, so each line it finds is looked at once more.
    ...(words === null ? [] : [['instr(lower(l.line), lower(?)) > 0', words] as const]),
  ]
}

/**
 * The same question in parts, each of which one index answers: for each source, and for warnings and
 * errors apart from the rest. So whatever is rare is found without reading what is not.
 */
const partsOf = (asked: LinesAsked): readonly LinesAsked[] => {
  const { levels, sources, words } = asked
  if (words !== null) return [asked]

  const grave = levels.filter(Level.isGrave)
  const isApart = grave.length > 0 && levels.includes('debug') && !levels.includes('info')
  const byLevel = isApart ? [grave, ['debug'] as const] : [levels]
  const bySource = sources.length === 0 ? [[]] : sources.map((source) => [source])
  return byLevel.flatMap((some) =>
    bySource.map((one) => ({ ...asked, levels: some, sources: one })),
  )
}

/** What the index of words can lead to, of all that is asked. */
const wordsToFind = ({ words, fields }: LinesAsked): readonly (readonly string[])[] => [
  ...(words === null ? [] : [[words]]),
  ...fields
    .filter(({ isLeftOut }) => !isLeftOut)
    .flatMap(({ name, value }) =>
      name === PART ? WordsIndex.ofPart(value) : WordsIndex.ofField(withoutQuotes(name), value),
    ),
]

const ofFault = (fault: number): readonly Condition[] => [['l.fault = ? AND l.fault > 0', fault]]

/** The lines themselves: docs/specs/011-logs/logs.md. */
export const LineDays = {
  /**
   * A line is numbered by its second, and by its place in it. So the numbers stand in the order of
   * time, and any stretch of time is a stretch of numbers.
   */
  firstNumberOf: (at: number): number => Math.floor(at / SECOND) * IN_A_SECOND,

  dayOf: (at: number): number => Math.floor(at / DAY),

  in: (sql: Sql) => {
    const codes = LineCode.in(sql)

    /** The days that have lines, the newest first. */
    const days = (): readonly number[] =>
      sql
        .run(
          `SELECT CAST(substr(name, 7) AS INTEGER) AS day FROM sqlite_master
          WHERE type = 'table' AND name GLOB 'lines_[0-9]*' ORDER BY day DESC`,
        )
        .map((row) => Column.number(row, 'day'))

    const addTo = (day: number, lines: readonly LineToKeep[]): void => {
      if (!days().includes(day)) for (const table of tablesOf(day)) sql.run(table)

      sql.run(
        `INSERT INTO lines_${day} (number, at, level, source, fault, part, fields_at, fields_end, line, code)
        SELECT first + row_number() OVER (PARTITION BY first ORDER BY value ->> 1, key) - 1
          + coalesce((SELECT max(number) + 1 - first FROM lines_${day}
              WHERE number >= first AND number < first + ${IN_A_SECOND}), 0),
          value ->> 1, value ->> 2, value ->> 3, value ->> 4, value ->> 5, value ->> 6, value ->> 7,
          value ->> 8, value ->> 9
        FROM (SELECT key, value, value ->> 0 AS first FROM json_each(?))`,
        JSON.stringify(
          lines.map((one) => [
            LineDays.firstNumberOf(one.at),
            one.at,
            Level.rank(one.level),
            one.source,
            one.faultNumber,
            one.part,
            one.fieldsAt,
            one.fieldsEnd,
            one.line,
            one.code.length === 0 ? null : JSON.stringify(one.code.map(CodeAround.key)),
          ]),
        ),
      )
      codes.add(
        day,
        lines.flatMap(({ code }) => code),
      )
    }

    /** Those of one day at one side of a number, the nearest first. */
    const nearestOf = (
      day: number,
      asked: LinesAsked,
      side: Side,
      most: number,
      more: readonly Condition[],
    ): readonly Row[] => {
      const found = wordsToFind(asked)
      const [lines, number] =
        found.length === 0
          ? [`lines_${day} AS l`, 'l.number']
          : [`words_${day} AS w JOIN lines_${day} AS l ON l.number = w.rowid`, 'w.rowid']
      const conditions: readonly Condition[] = [
        'before' in side ? [`${number} < ?`, side.before] : [`${number} > ?`, side.after],
        ...(found.length === 0
          ? []
          : [[`w.words_${day} MATCH ?`, WordsIndex.matchOf(found)] as const]),
        ...conditionsOf(asked, number),
        ...more,
      ]

      return sql.run(
        `SELECT l.* FROM ${lines} WHERE ${conditions.map(([condition]) => condition).join(' AND ')}
        ORDER BY ${number} ${'before' in side ? 'DESC' : 'ASC'} LIMIT ?`,
        ...conditions.flatMap(([, ...values]) => values),
        most,
      )
    }

    const nearestIn = (
      day: number,
      parts: readonly LinesAsked[],
      side: Side,
      most: number,
      more: readonly Condition[],
    ): readonly Row[] => {
      const direction = 'before' in side ? -1 : 1
      return parts
        .flatMap((part) => nearestOf(day, part, side, most, more))
        .toSorted(
          (one, other) =>
            direction * (Column.number(one, 'number') - Column.number(other, 'number')),
        )
        .slice(0, most)
    }

    const nearest = (
      asked: LinesAsked,
      side: Side,
      most: number,
      more: readonly Condition[] = [],
    ): readonly LineKept[] => {
      const from = asked.since === null ? -Infinity : LineDays.dayOf(asked.since)
      const to = asked.until === null ? Infinity : LineDays.dayOf(asked.until)
      const isAhead = (day: number): boolean =>
        'before' in side ? day * IN_A_DAY < side.before : (day + 1) * IN_A_DAY > side.after
      const ahead = days().filter((day) => day >= from && day <= to && isAhead(day))
      const parts = partsOf(asked)
      const inOrder = 'before' in side ? ahead : ahead.toReversed()

      return inOrder
        .reduce<readonly Row[]>(
          (rows, day) =>
            rows.length >= most
              ? rows
              : [...rows, ...nearestIn(day, parts, side, most - rows.length, more)],
          [],
        )
        .map(lineIn)
    }

    return {
      days,

      add: (lines: readonly LineToKeep[]): void => {
        for (const [day, ofDay] of Map.groupBy(lines, ({ at }) => LineDays.dayOf(at))) {
          addTo(day, ofDay)
        }
      },

      nearest,

      /** One line by its number, or null when it is not there. */
      one: (number: number): LineKept | null => {
        const day = Math.floor(number / IN_A_DAY)
        if (!days().includes(day)) return null
        const [row] = sql.run(`SELECT * FROM lines_${day} WHERE number = ?`, number)
        return row === undefined ? null : lineIn(row)
      },

      /** The rows of code that came with a line that is there. */
      codeOf: (number: number): readonly CodeAround[] =>
        codes.of(Math.floor(number / IN_A_DAY), number),

      /** The nearest line of a fault at one side of a number, or null without any. */
      ofFault: (fault: number, side: Side): LineKept | null =>
        nearest(EVERY_LINE, side, 1, ofFault(fault))[0] ?? null,

      /** The latest lines of a fault, the newest first. */
      latestOfFault: (fault: number, asked: LinesAsked, most: number): readonly LineKept[] =>
        nearest(asked, { before: Number.MAX_SAFE_INTEGER }, most, ofFault(fault)),

      /** How many lines of a fault are kept, up to this number. */
      countOfFault: (fault: number, upTo = Number.MAX_SAFE_INTEGER): number =>
        days()
          .flatMap((day) =>
            sql.run(
              `SELECT count(*) AS came FROM lines_${day} WHERE fault = ? AND fault > 0 AND number <= ?`,
              fault,
              upTo,
            ),
          )
          .reduce((all, row) => all + Column.number(row, 'came'), 0),

      /** Forgets a day, and all that was written down to find its lines. */
      drop: (day: number): void => {
        sql.run(`DROP TABLE words_${day}`)
        sql.run(`DROP TABLE lines_${day}`)
        codes.drop(day)
      },
    }
  },
} as const

export const EVERY_LINE: LinesAsked = {
  since: null,
  until: null,
  levels: [],
  sources: [],
  notSources: [],
  words: null,
  fields: [],
}
