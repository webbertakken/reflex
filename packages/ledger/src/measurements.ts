import type { Budget, InRound, Measured, MeasurementTold, Standing } from '@reflex/measuring'
import { Column, type Row, type Sql } from './sql.ts'

/** A round, and which commit it was of. */
export type RoundOf = {
  readonly round: number
  readonly commit: string
  readonly committed: number
  /** Which commit of the main branch that is, or null where nobody could count. */
  readonly nth: number | null
  readonly at: number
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
}

/** A measurement that was over its budget for longer than chance explains. */
export type OverKept = MeasurementKept & { readonly standing: { readonly spell: SpellKept } }

/** What a measurement was in one round. */
export type InRoundKept = InRound & RoundOf & { readonly isPushed: boolean }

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
  standing: Column.json(row, 'standing', isStanding),
})

/** What is known of each measurement: docs/specs/015-measurements/measurements.md. */
export const Measurements = {
  in: (sql: Sql) => ({
    /** Every one, in the order in which they first came. */
    all: (): readonly MeasurementKept[] =>
      sql.run(`SELECT * FROM measurements ORDER BY number`).map(measurementIn),

    ofGroup: (group: string): readonly MeasurementKept[] =>
      sql
        .run(`SELECT * FROM measurements WHERE family = ? ORDER BY number`, group)
        .map(measurementIn),

    /** Its rounds at the end, the first one first. */
    rounds: (measurement: number, most: number, among = 'pushed = 1'): readonly InRoundKept[] =>
      sql
        .run(
          `SELECT measured.*, name, nth, pushed, speed FROM measured JOIN rounds ON rounds.id = round
          WHERE measurement = ? AND ${among}
          ORDER BY measured.committed DESC, measured.at DESC LIMIT ?`,
          measurement,
          most,
        )
        .map((row) => ({
          round: Column.number(row, 'round'),
          commit: Column.text(row, 'name'),
          committed: Column.number(row, 'committed'),
          nth: Column.orNull(row, 'nth'),
          at: Column.number(row, 'at'),
          measured: measuredIn(row),
          budget: budgetIn(row),
          speed: Column.orNull(row, 'speed'),
          isPushed: Column.number(row, 'pushed') === 1,
        }))
        .toReversed(),
  }),
} as const
