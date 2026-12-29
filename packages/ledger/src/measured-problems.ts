import { GroupOver, OverBudget } from '@reflex/measuring'
import type { KnownSentence, Standing } from '@reflex/problems'
import {
  Measurements,
  type InRoundKept,
  type MeasurementKept,
  type OverKept,
} from './measurements.ts'
import { NOTHING } from './met-errors.ts'
import { Column, onlyRow, type Sql } from './sql.ts'

/** The place of a problem that no error told, but the rounds of its makers. */
export const MEASURED = 'measured'

/** What the problem of a group is made of. */
export type MeasuredProblem = {
  /** Those that were over their budget the last time, together. */
  readonly over: readonly OverKept[]
  /** Whether one of them still is, as far as its rounds tell. */
  readonly isOpen: boolean
}

/** The same with the one that is furthest over its budget, or was, and its last rounds. */
export type MeasuredWhole = MeasuredProblem & {
  readonly furthest: (OverKept & { readonly lately: readonly InRoundKept[] }) | null
}

/** So many of its rounds are drawn. */
const DRAWN = 32

/** The repair of any of them asks for the same. */
const KIND = 'over its budget'

const DAY = 86_400_000

/** What nobody measured for so long is in no list any more. */
const LISTED_FOR = 90 * DAY

const wasOver = (one: MeasurementKept): one is OverKept => one.standing.spell !== null

const isOpen = ({ standing }: OverKept): boolean => standing.spell.ended === null

/** docs/specs/015-measurements/measurements.md, "One problem". */
export const MeasuredProblems = {
  in: (sql: Sql) => {
    const measurements = Measurements.in(sql)

    const of = (group: string): MeasuredProblem => {
      const over = GroupOver.together(
        measurements.ofGroup(group).filter(wasOver),
        ({ standing: { spell } }) => ({
          began: spell.began.committed,
          ended: spell.ended?.committed ?? null,
        }),
      )
      return { over, isOpen: over.some(isOpen) }
    }

    return {
      of,

      whole: (group: string): MeasuredWhole => {
        const its = of(group)
        const [furthest] = GroupOver.inOrder(its.over, ({ standing }) => ({
          times: standing.timesBudget,
          budget: standing.budget,
        }))
        return {
          ...its,
          furthest: furthest
            ? { ...furthest, lately: measurements.rounds(furthest.number, DRAWN) }
            : null,
        }
      },

      /** Whether it is over its budget, by rounds that are not older than so. */
      isOpenSince: (group: string, since: number): boolean =>
        of(group).over.some((one) => isOpen(one) && one.last >= since),

      /** Whether it still waits for somebody. */
      isListed: (group: string, now: number): boolean =>
        of(group).over.some((one) => isOpen(one) && one.last > now - LISTED_FOR),

      numberOf: (group: string): number | null => {
        const [row] = sql.run(
          `SELECT number FROM problems WHERE place = '${MEASURED}' AND step = ?`,
          group,
        )
        return row === undefined ? null : Column.number(row, 'number')
      },

      /** Makes a problem of a group, from the round on that told it. */
      begin: (group: string): number => {
        const told = of(group).over.map(({ standing }) => standing.spell.told.at)
        return Column.number(
          onlyRow(
            sql.run(
              `INSERT INTO problems (place, step, words, file, first)
              VALUES ('${MEASURED}', ?, '${NOTHING}', '${NOTHING}', ?) RETURNING number`,
              group,
              Math.min(...told),
            ),
          ),
          'number',
        )
      },

      /** What it says, as a sentence that the makers would know. */
      sentence: (group: string): KnownSentence => ({
        words: NOTHING,
        owner: 'project',
        repair: KIND,
        means: GroupOver.heading(
          group,
          of(group).over.map(({ standing: { timesBudget, budget } }) => ({
            times: timesBudget,
            budget,
          })),
        ),
      }),

      /** Where its repair stands, by the one of its measurements that needs the most rounds. */
      repaired: (group: string, foundProven: { readonly expected: number } | null): Standing => {
        const { over, isOpen: goesOn } = of(group)
        const each = over.map((one) => {
          const { spell, repair, repairedIn } = one.standing
          const before = { over: spell.over, of: spell.of - spell.within }
          // One that ended by itself needs no round with the repair.
          const runs = isOpen(one) ? Math.min(spell.within, repair.rounds) : spell.within
          return {
            isOpen: isOpen(one),
            came: repair.isBack ? repair.over : 0,
            repairedIn,
            runs,
            needed: Number(OverBudget.needed(before)),
            expected: (before.over / before.of) * runs,
          }
        })
        const [slowest] = each
          .filter((one) => one.isOpen || !goesOn)
          .toSorted((one, other) => one.runs / one.needed - other.runs / other.needed)
        if (slowest === undefined) return { state: 'repaired' }
        const expected = Math.max(slowest.expected, foundProven?.expected ?? 0)

        const came = each.reduce((sum, one) => sum + one.came, 0)
        if (came > 0) return { state: 'back', expected, came }
        if (!goesOn) return { state: 'proven', expected }

        const since = each.flatMap((one) => (one.repairedIn === null ? [] : [one.repairedIn.at]))
        if (since.length === 0) return { state: 'repaired' }
        const { runs, needed } = slowest
        const thirds = Math.floor((3 * runs) / needed)
        return { state: 'being proven', expected, thirds, runs, needed, since: Math.min(...since) }
      },
    }
  },
} as const
