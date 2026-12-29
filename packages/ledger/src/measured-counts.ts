import { Standing, type State } from '@reflex/measuring'
import { Measurements, type MeasurementKept } from './measurements.ts'
import { Column, onlyRow, type Sql } from './sql.ts'

/** How what is measured stands, in numbers. */
export type MeasuredCounts = {
  readonly all: number
  /** How many of them have a budget. */
  readonly budgets: number
  readonly over: number
  /** How many got worse, and whether each of those has a budget. */
  readonly worse: number
  readonly isWorseWithin: boolean
}

type Standed = Pick<MeasurementKept, 'standing'> & { readonly state: State }

const DAY = 86_400_000

/** What nobody measured for so long is in no list any more. */
const LISTED_FOR = 90 * DAY

/** docs/specs/015-measurements/measurements.md, "What leads there". */
export const MeasuredCounts = {
  isLately: ({ last }: Pick<MeasurementKept, 'last'>, now: number): boolean =>
    last > now - LISTED_FOR,

  of: (measurements: readonly Standed[]): MeasuredCounts => {
    const hasBudget = ({ standing }: Standed): boolean => standing.budget !== null
    const worse = measurements.filter(({ state }) => state === 'worse')
    return {
      all: measurements.length,
      budgets: measurements.filter(hasBudget).length,
      over: measurements.filter(({ state }) => state === 'over').length,
      worse: worse.length,
      isWorseWithin: worse.every(hasBudget),
    }
  },

  in: (sql: Sql) => {
    const measurements = Measurements.in(sql)

    return {
      /** Those of a project, or null where nothing is measured. */
      now: (now: number): MeasuredCounts | null => {
        const counts = MeasuredCounts.of(
          measurements
            .all()
            // Without a round that counts there is nothing between two moves.
            .filter((one) => MeasuredCounts.isLately(one, now) && one.standing.stretches.length > 0)
            .map(({ standing }) => ({ standing, state: Standing.state(standing, now) })),
        )
        return counts.all === 0 ? null : counts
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
