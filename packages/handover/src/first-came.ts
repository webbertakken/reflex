import type { Course } from '@reflex/counting'
import { Count } from './count.ts'
import { Times } from './times.ts'

const DAY = 86_400_000

/** That none came before the first one is chance once in so many times. */
const WRONG_ONCE_IN = 20

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** That something is told for a shorter time than what stands beside it, though nobody said so. */
export const FirstCame = {
  /**
   * As in `The first of them came today, so those before it are not told.` Null where it came all
   * along, and where chance explains that none came at first, by how much of all else came until then.
   */
  late: (
    { days }: Pick<Course, 'days'>,
    /** All that came there. */
    all: Pick<Course, 'days'>,
    /** So many days are told, the running one among them. */
    span: number,
    now: number,
  ): string | null => {
    const told = days.slice(-span)
    const first = told.findIndex((count) => count > 0)
    if (first < 1) return null
    const left = told.length - first
    const since = sumOf(all.days.slice(-left)) / Math.max(1, sumOf(all.days.slice(-span)))
    if (since ** sumOf(told) * WRONG_ONCE_IN > 1) return null
    const day = Math.floor(now / DAY) - left + 1
    const when = left === 1 ? 'today' : Times.within({ day }, now)
    return `The first of them came ${when}, so those before it are not told.`
  },

  /** As in `Dive logs given: 1, counted later than the others.` */
  step: ({ name, count }: { readonly name: string; readonly count: number }): string =>
    `${name}: ${Count.inDigits(count)}, counted later than the others.`,
} as const
