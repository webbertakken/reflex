import { Course } from '@reflex/counting'
import type { DaysOfPage } from './stretch.ts'

type Doers = Readonly<Record<'person' | 'pipeline' | 'agent', Course>>

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/**
 * How often each visitor did something, at least, in a span and in the one before it: with all who
 * came in the hours or days in which it came. One is all that is known where nobody counts who came, and of what agents do.
 */
export const EachDid = {
  of: ({ person, pipeline, agent }: Doers, came: Course | null, span: DaysOfPage): number => {
    if (came === null || Course.inYear(pipeline) + Course.inYear(agent) > 0) return 1
    // By the hour where that is kept, for on one day nearly everybody comes.
    const lineOf = (one: Course) => (span === 1 ? one.hours : one.days.slice(-2 * span))
    const [each, visitors] = [lineOf(person), lineOf(came)]
    const did = visitors.filter((_, nth) => Number(each.at(nth - visitors.length)) > 0)
    return Math.max(1, sumOf(each) / Math.max(1, sumOf(did)))
  },
} as const
