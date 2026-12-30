import { Standing, type State } from '@reflex/measuring'
import { Measurements, type MeasurementKept } from './measurements.ts'
import { Column, onlyRow, type Sql } from './sql.ts'

/** What a sentence about everything that is measured goes by: how each stands, and how old that is. */
export type MeasuredBriefly = {
  readonly each: readonly (Pick<MeasurementKept, 'group' | 'unit' | 'standing'> & {
    readonly state: State
  })[]
  /** The rounds that count. */
  readonly rounds: {
    readonly many: number
    readonly since: number
    readonly last: { readonly at: number }
  }
}

const DAY = 86_400_000

/** What nobody measured for so long is in no list any more. */
const LISTED_FOR = 90 * DAY

/** docs/specs/015-measurements/measurements.md, "What leads there". */
export const MeasuredBriefly = {
  isLately: ({ last }: Pick<MeasurementKept, 'last'>, now: number): boolean =>
    last > now - LISTED_FOR,

  in: (sql: Sql) => {
    const measurements = Measurements.in(sql)

    return {
      /** Those of a project, or null where nothing is measured. */
      now: (now: number): MeasuredBriefly | null => {
        const each = measurements
          .all()
          // Without a round that counts there is nothing between two moves.
          .filter((one) => MeasuredBriefly.isLately(one, now) && one.standing.stretches.length > 0)
          .map(({ group, unit, standing }) => ({
            group,
            unit,
            standing,
            state: Standing.state(standing, now),
          }))
        if (each.length === 0) return null

        const rounds = onlyRow(
          sql.run(
            `SELECT count(*) AS many, min(at) AS since, max(at) AS last FROM rounds WHERE pushed = 1`,
          ),
        )
        return {
          each,
          rounds: {
            many: Column.number(rounds, 'many'),
            since: Column.number(rounds, 'since'),
            last: { at: Column.number(rounds, 'last') },
          },
        }
      },

      /** How many of them a round had that came since then. */
      cameSince: (since: number): number =>
        Column.number(
          onlyRow(
            sql.run(
              `SELECT count(DISTINCT measurement) AS many FROM measured
              WHERE round IN (SELECT id FROM rounds WHERE pushed = 1 AND at >= ?)`,
              since,
            ),
          ),
          'many',
        ),
    }
  },
} as const
