import { Day, type ProjectEvent } from '@reflex/counting'
import { FactAt } from '@reflex/ledger'
import { Count } from './count.ts'

/** How many ended well after all, and what these did, as its makers say it. */
export type After = { readonly count: number; readonly says: string }

const HOUR = 3_600_000

/** What the makers of a project call bad, on every page that tells it: docs/specs/004-interface-design/parts.md, "What went wrong". */
export const BadTold = {
  /**
   * What became of it, which decides how bad it is, as in `All but 2 of them went on by themselves.`
   * Null where nobody says so, and of a single one, for the words of its makers are of many.
   */
  became: (count: number, after: After | null): string | null => {
    if (after === null || count < 2) return null
    const { says } = after
    const not = count - after.count
    if (not <= 0) return `All of them ${says}.`
    if (after.count === 0) return `None of them ${says}.`
    return not < after.count
      ? `All but ${Count.inDigits(not)} of them ${says}.`
      : `${Count.inDigits(after.count)} of them ${says}, and ${Count.inDigits(not)} did not.`
  },

  /** Where somebody asks why it happened on this day, behind the project. */
  askAt: (event: ProjectEvent, day: Day): string =>
    FactAt.address({ day, name: 'happened', event }),

  /** The day of which most of these hours are, the first of which began at a moment. */
  dayOf: (hours: readonly number[], from: number): Day => {
    const each = Map.groupBy(
      hours.map((count, nth) => ({ count, day: Day.of(new Date(from + nth * HOUR)) })),
      ({ day }) => day,
    )
    const days = [...each].map(([day, those]) => ({
      day,
      count: those.reduce((sum, one) => sum + one.count, 0),
    }))
    return days.reduce((most, one) => (one.count >= most.count ? one : most)).day
  },
} as const
