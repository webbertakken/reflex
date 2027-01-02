import { Day, type ProjectEvent } from '@reflex/counting'
import { FactAt, type BadLately, type Vital } from '@reflex/ledger'
import { HowBad } from '@reflex/messages'
import { Count } from './count.ts'
import { VitalWords } from './vital-words.ts'

/** How many ended well after all, and what these did, as its makers say it. */
export type After = {
  readonly count: number
  readonly says: string
  /** What the others did, or null where nobody says so. */
  readonly others: string | null
}

const HOUR = 3_600_000

/** What the makers of a project call bad, on every page that tells it: docs/specs/004-interface-design/parts.md, "What went wrong". */
export const BadTold = {
  /**
   * What became of it, which decides how bad it is, as in `All but 2 of them went on by themselves.`,
   * and what the others did where its makers say so.
   * Null where nobody says so, and of a single one, for the words of its makers are of many.
   */
  became: (count: number, after: After | null): string | null => {
    if (after === null || count < 2) return null
    const { says, others } = after
    const not = count - after.count
    if (not <= 0) return `All of them ${says}.`
    if (after.count === 0)
      return `None of them ${says}.${others === null ? '' : ` They ${others}.`}`
    if (others !== null) {
      const most =
        not < after.count ? `All but ${Count.inDigits(not)}` : Count.inDigits(after.count)
      return `${most} of them ${says}. The other ${not === 1 ? 'one' : Count.inDigits(not)} ${others}.`
    }
    return not < after.count
      ? `All but ${Count.inDigits(not)} of them ${says}.`
      : `${Count.inDigits(after.count)} of them ${says}, and ${Count.inDigits(not)} did not.`
  },

  /** How often it came, and which share that is, as in `225 times in 24 hours, about one to every 12 turns`. */
  often: (
    { count, among, isOfVital }: Pick<BadLately, 'count' | 'among' | 'isOfVital'>,
    counts: Vital['counts'],
  ): string => {
    const each = Math.round(among)
    // What was only late got done after all, so nobody lost one in so many by it.
    const isShare = isOfVital && among !== HowBad.LATE && each > 1
    const share = isShare ? `, about one to every ${each} ${VitalWords.namesOf(counts)[1]}` : ''
    return `${Count.of(count, 'time')} in 24 hours${share}`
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
