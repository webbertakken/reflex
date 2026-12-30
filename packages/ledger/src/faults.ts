import { Level, type FaultOfLine } from '@reflex/lines'
import { levelIn } from './level-in.ts'
import type { Refused } from './repairs.ts'
import { Column, onlyRow, type Row, type Sql, type Value } from './sql.ts'

const DAY = 86_400_000
const IGNORED_LINES = 100
const LONGEST_ROW = 1000

export type FaultState = 'new' | 'ongoing' | 'resolved' | 'came back' | 'ignored'

/** What a person or an agent says of a fault: docs/specs/011-logs/faults.md, "Its states". */
export type FaultChoice = 'resolve' | 'unresolve' | 'ignore' | 'unignore'

export type FaultOrder = 'last' | 'most' | 'newest'

export type Fault = {
  readonly number: number
  readonly words: string
  readonly arose: string
  /** The row that its words were made of, as it last came. */
  readonly row: string
  readonly level: Level
  readonly state: FaultState
  readonly first: number
  readonly last: number
  /** How many lines of it there ever were. */
  readonly all: number
}

export type CameWithFault = {
  readonly at: number
  readonly level: Level
  readonly fault: FaultOfLine
}

export type FaultsAsked = {
  readonly words: string | null
  readonly order: FaultOrder
  /** Whether those that are resolved or ignored are shown as well. */
  readonly withAll: boolean
  readonly most: number
}

const isIgnoredAt = (now: number): string =>
  `(faults.resolved IS NULL AND coalesce(faults.ignored_until, 0) > ${now} AND faults.came < faults.ignored_came)`

const stateAt = (now: number): string => `CASE WHEN faults.resolved IS NOT NULL THEN 'resolved'
  WHEN ${isIgnoredAt(now)} THEN 'ignored' WHEN faults.back IS NOT NULL THEN 'came back'
  WHEN faults.first > ${now - DAY} THEN 'new' ELSE 'ongoing' END`

const STATES = ['new', 'ongoing', 'resolved', 'came back', 'ignored'] as const

/** What is broken comes before what only may be, in every order. */
const ORDERS = {
  last: 'last DESC, number DESC',
  most: 'times DESC, last DESC',
  newest: 'first DESC, number DESC',
} as const satisfies Record<FaultOrder, string>

/** From which states each choice can be made, and what it writes down. `?1` is now. */
const CHOICES = {
  resolve: {
    from: ['new', 'ongoing', 'came back', 'ignored'],
    writes: 'resolved = ?1, back = NULL, ignored_until = NULL, ignored_came = NULL',
  },
  unresolve: { from: ['resolved'], writes: 'resolved = NULL' },
  ignore: {
    from: ['new', 'ongoing', 'came back'],
    writes: `back = NULL, ignored_until = ?1 + ${DAY}, ignored_came = came + ${IGNORED_LINES}`,
  },
  unignore: { from: ['ignored'], writes: 'ignored_until = NULL, ignored_came = NULL' },
} as const satisfies Record<
  FaultChoice,
  { readonly from: readonly FaultState[]; readonly writes: string }
>

const faultIn = (row: Row): Fault => ({
  number: Column.number(row, 'number'),
  words: Column.text(row, 'words'),
  arose: Column.text(row, 'arose'),
  row: Column.text(row, 'row'),
  level: levelIn(row),
  state: Column.oneOf(row, 'state', STATES),
  first: Column.number(row, 'first'),
  last: Column.number(row, 'last'),
  all: Column.number(row, 'came'),
})

const columnsAt = (now: number): string => `faults.*, ${stateAt(now)} AS state`

/** What warnings and errors in log lines have in common: docs/specs/011-logs/faults.md. */
export const Faults = {
  in: (sql: Sql) => {
    const find = (number: number, now: number): Fault | null => {
      const [row] = sql.run(`SELECT ${columnsAt(now)} FROM faults WHERE number = ?`, number)
      return row === undefined ? null : faultIn(row)
    }

    return {
      find,

      /** Of every fault what tells whether it is a problem, the last seen first. */
      rows: (): readonly Pick<Fault, 'number' | 'row' | 'all' | 'last'>[] =>
        sql.run(`SELECT number, row, came, last FROM faults ORDER BY last DESC`).map((row) => ({
          number: Column.number(row, 'number'),
          row: Column.text(row, 'row'),
          all: Column.number(row, 'came'),
          last: Column.number(row, 'last'),
        })),

      /** Adds lines to their faults, and gives the number of each by its key. */
      add: (came: readonly CameWithFault[]): ReadonlyMap<number, number> => {
        const faults = [...Map.groupBy(came, ({ fault }) => fault.key)].map(([key, lines]) => {
          const inOrder = lines.toSorted((one, other) => one.at - other.at)
          const [first, last] = [inOrder[0], inOrder.at(-1)]
          return [
            key,
            last?.fault.words,
            last?.fault.arose,
            last?.fault.row.slice(0, LONGEST_ROW),
            Math.max(...lines.map(({ level }) => Level.rank(level))),
            first?.at,
            last?.at,
            lines.length,
          ]
        })
        const rows = sql.run(
          `INSERT INTO faults (key, words, arose, row, level, first, last, came)
          SELECT value ->> 0, value ->> 1, value ->> 2, value ->> 3, value ->> 4, value ->> 5,
            value ->> 6, value ->> 7 FROM json_each(?) WHERE true
          ON CONFLICT (key) DO UPDATE SET
            arose = iif(excluded.last >= last, excluded.arose, arose),
            row = iif(excluded.last >= last, excluded.row, row),
            level = max(level, excluded.level),
            first = min(first, excluded.first),
            last = max(last, excluded.last),
            came = came + excluded.came,
            back = iif(excluded.last > resolved, excluded.last, back),
            resolved = iif(excluded.last > resolved, NULL, resolved)
          RETURNING key, number`,
          JSON.stringify(faults),
        )
        return new Map(rows.map((row) => [Column.number(row, 'key'), Column.number(row, 'number')]))
      },

      /**
       * Those among counts, which are a statement that gives a fault and how many lines it has. It
       * says how many there are in all, for only the first of them are given.
       */
      among: (
        [counts, values]: readonly [string, readonly Value[]],
        { words, order, withAll, most }: FaultsAsked,
        now: number,
      ): {
        readonly faults: readonly (Fault & { readonly times: number })[]
        readonly many: number
        /** How many of all those are errors. The others are warnings. */
        readonly errors: number
      } => {
        const rows = sql.run(
          `SELECT *, count(*) OVER () AS many,
            sum(level = ${Level.rank('error')}) OVER () AS errors FROM (
            SELECT ${columnsAt(now)}, counts.came AS times
            FROM (${counts}) AS counts JOIN faults ON faults.number = counts.fault
            WHERE ? IS NULL OR instr(lower(faults.words || ' ' || faults.arose), lower(?)) > 0
          ) ${withAll ? '' : `WHERE state NOT IN ('resolved', 'ignored')`}
          ORDER BY level DESC, ${ORDERS[order]} LIMIT ?`,
          ...values,
          words,
          words,
          most,
        )
        const [first] = rows
        return {
          faults: rows.map((row) => ({ ...faultIn(row), times: Column.number(row, 'times') })),
          many: first === undefined ? 0 : Column.number(first, 'many'),
          errors: first === undefined ? 0 : Column.number(first, 'errors'),
        }
      },

      /** How many wait for nothing and are not over, of those that came since. */
      open: (since: number, now: number): number =>
        Column.number(
          onlyRow(
            sql.run(
              `SELECT count(*) AS many FROM faults
              WHERE last >= ? AND resolved IS NULL AND NOT ${isIgnoredAt(now)}`,
              since,
            ),
          ),
          'many',
        ),

      choose: (number: number, choice: FaultChoice, now: number): Fault | Refused | null => {
        const fault = find(number, now)
        if (fault === null) return null

        const { from, writes } = CHOICES[choice]
        if (!from.some((state) => state === fault.state)) {
          return { refused: `it is ${fault.state}, so nobody can ${choice} it` }
        }
        sql.run(`UPDATE faults SET ${writes} WHERE number = ?2`, now, number)
        return find(number, now)
      },

      forget: (until: number): void => {
        sql.run(`DELETE FROM faults WHERE last < ?`, until)
      },
    }
  },
} as const
