import type { Budget, InRound, Measured, MeasurementTold, Round, Standing } from '@reflex/measuring'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

/** A round, and which commit it was of. */
export type RoundOf = {
  readonly round: number
  readonly commit: string
  readonly committed: number
  /** Which commit of the main branch that is, or null where nobody could count. */
  readonly nth: number | null
  readonly at: number
}

/** A round with where it was measured. */
export type RoundSeen = RoundOf & {
  readonly by: Round['by']
  /** Where more of it stands. */
  readonly link: string | null
  readonly speed: number | null
}

/** The last time that a measurement was over its budget. */
export type SpellKept = {
  /** The first round that was over, and the one before that where there is one. */
  readonly began: RoundOf
  readonly before: RoundOf | null
  /** The one with which that was more than chance. */
  readonly told: RoundOf
  /** The one that proved its end, or null before that. */
  readonly ended: RoundOf | null
  /** In how many rounds it was over, of how many, and how many were within the budget at last. */
  readonly over: number
  readonly of: number
  readonly within: number
}

export type StandingKept = Standing & {
  readonly spell: SpellKept | null
  /** The first round with its repair, or null without one. */
  readonly repairedIn: RoundOf | null
}

export type MeasurementKept = Omit<MeasurementTold, 'measured' | 'budget'> & {
  readonly number: number
  /** Its address within the page of all of them. */
  readonly path: string
  readonly last: number
  readonly standing: StandingKept
  /** How often it was over when somebody chose to be asked later, or null when nobody did. */
  readonly later: number | null
}

/** A measurement that was over its budget for longer than chance explains. */
export type OverKept = MeasurementKept & { readonly standing: { readonly spell: SpellKept } }

/** What a measurement was in one round. */
export type InRoundKept = InRound & RoundSeen & { readonly isPushed: boolean }

/** What the rounds of a measurement are known by. */
export const COMMIT = /^[\da-f]{7,64}$/

export const NO_COMMIT = {
  refused: 'what was measured is repaired in a commit, such as 499aaea1c07d',
} as const

/** How a value is kept beside a bound. */
export const SIDES = { under: -1, is: 0, over: 1 } as const

const measuredIn = (row: Row): Measured => {
  const [value, side] = [Column.number(row, 'value'), Column.number(row, 'side')]
  if (side === SIDES.is) return { is: value }
  return side === SIDES.under ? { under: value } : { over: value }
}

const budgetIn = (row: Row): Budget | null => {
  const [atMost, atLeast] = [Column.orNull(row, 'at_most'), Column.orNull(row, 'at_least')]
  if (atMost !== null) return { atMost }
  return atLeast === null ? null : { atLeast }
}

export const textOrNull = (row: Row, column: string): string | null =>
  row[column] === null ? null : Column.text(row, column)

const isStanding = (value: object): value is StandingKept => 'spells' in value

const isMoreGoodIn = (row: Row): boolean | null => {
  const more = Column.orNull(row, 'more')
  return more === null ? null : more === 1
}

const measurementIn = (row: Row): MeasurementKept => ({
  number: Column.number(row, 'number'),
  group: Column.text(row, 'family'),
  name: Column.text(row, 'name'),
  path: Column.text(row, 'path'),
  unit: textOrNull(row, 'unit'),
  means: textOrNull(row, 'means'),
  how: textOrNull(row, 'how'),
  isMoreGood: isMoreGoodIn(row),
  last: Column.number(row, 'last'),
  later: Column.orNull(row, 'later'),
  standing: Column.json(row, 'standing', isStanding),
})

const BY = ['workflow', 'hand'] as const

/** A row that has a round, with its number in this column. */
const roundIn = (row: Row, number: string): RoundSeen => ({
  round: Column.number(row, number),
  commit: Column.text(row, 'name'),
  committed: Column.number(row, 'committed'),
  nth: Column.orNull(row, 'nth'),
  at: Column.number(row, 'at'),
  by: row['by'] === null ? null : Column.oneOf(row, 'by', BY),
  link: textOrNull(row, 'link'),
  speed: Column.orNull(row, 'speed'),
})

/** What is known of each measurement: docs/specs/015-measurements/measurements.md. */
export const Measurements = {
  /** So many rounds at the end tell where a measurement stands. */
  lookedAt: 400,

  in: (sql: Sql) => ({
    /** Every one, in the order in which they first came. */
    all: (): readonly MeasurementKept[] =>
      sql.run(`SELECT * FROM measurements ORDER BY number`).map(measurementIn),

    ofGroup: (group: string): readonly MeasurementKept[] =>
      sql
        .run(`SELECT * FROM measurements WHERE family = ? ORDER BY number`, group)
        .map(measurementIn),

    /** The one with this address, or null when there is none. */
    at: (path: string): MeasurementKept | null => {
      const [row] = sql.run(`SELECT * FROM measurements WHERE path = ?`, path)
      return row === undefined ? null : measurementIn(row)
    },

    /** How many rounds it has, also those that count for nothing. */
    count: (measurement: number): number =>
      Column.number(
        onlyRow(
          sql.run(`SELECT count(*) AS many FROM measured WHERE measurement = ?`, measurement),
        ),
        'many',
      ),

    /** The round that counts and was measured last. */
    lastRound: (): RoundSeen | null => {
      const [row] = sql.run(`SELECT * FROM rounds WHERE pushed = 1 ORDER BY at DESC LIMIT 1`)
      return row === undefined ? null : roundIn(row, 'id')
    },

    /** The numbers of what a round measured. */
    inRound: (round: number): readonly number[] =>
      sql
        .run(`SELECT measurement FROM measured WHERE round = ?`, round)
        .map((row) => Column.number(row, 'measurement')),

    /** Its rounds at the end, the first one first. */
    rounds: (measurement: number, most: number, among = 'pushed = 1'): readonly InRoundKept[] =>
      sql
        .run(
          `SELECT measured.*, name, nth, pushed, speed, by, link FROM measured JOIN rounds ON rounds.id = round
          WHERE measurement = ? AND ${among}
          ORDER BY measured.committed DESC, measured.at DESC LIMIT ?`,
          measurement,
          most,
        )
        .map((row) => ({
          ...roundIn(row, 'round'),
          measured: measuredIn(row),
          budget: budgetIn(row),
          isPushed: Column.number(row, 'pushed') === 1,
        }))
        .toReversed(),
  }),
} as const
