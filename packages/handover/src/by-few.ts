import { Course, type ProjectEvent } from '@reflex/counting'
import type { CalledEvent, CalledGroup } from '@reflex/messages'
import { Count } from './count.ts'

/** What fewer than these did in an hour says nothing of who they were. */
const MANY = 20

/** Nobody does the same thing so often in an hour by hand (default). */
const EACH = 10

/** So much of it has to be so for all of it to be told as that. */
const MOST = 1 / 2

/** With fewer kinds than these beside it nobody knows what people do without the one that a few did. */
const FEWEST_OTHERS = 3

type OneOfThem = {
  readonly event: ProjectEvent
  readonly course: Course
  readonly is: Pick<CalledEvent, 'name'>
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** What one or two did over and over, most likely a script: docs/specs/004-interface-design/parts.md, "By a few". */
export type ByFew = {
  /** The most of it in one hour, and at most how many visitors came in that. */
  readonly most: number
  readonly visitors: number
}

export const ByFew = {
  /**
   * Null where as many people did it as one would think, and where nobody knows how many came. By the
   * last 48 hours, for of the days before those the hours are not kept.
   */
  of: ({ hours }: Pick<Course, 'hours'>, came: Pick<Course, 'hours'> | null): ByFew | null => {
    if (came === null) return null
    const each = hours
      // The running hour is the last of both.
      .map((count, nth) => ({
        count,
        visitors: Math.max(1, Math.ceil(came.hours.at(nth - hours.length) ?? 0)),
      }))
      .filter(({ count, visitors }) => count >= MANY && count > EACH * visitors)
      .toSorted((one, other) => other.count - one.count)
    const [first] = each
    return first !== undefined && sumOf(each.map(({ count }) => count)) >= MOST * sumOf(hours)
      ? { most: first.count, visitors: first.visitors }
      : null
  },

  /** As in `Without binary, 201 times: 90 of those came in one hour, from 2 visitors at most.` */
  says: (names: readonly string[], count: number, { most, visitors }: ByFew): string =>
    `Without ${names.join(' and ')}, ${Count.times(count)}: ${Count.inDigits(most)} of those came in one hour, from ${Count.of(visitors, 'visitor')} at most.`,

  /** A group without what one or two did over and over, where there is enough beside it to tell what people do. */
  apart: (
    group: CalledGroup,
    {
      those,
      now,
      came,
      kindCalled,
    }: {
      readonly those: (events: readonly ProjectEvent[]) => readonly OneOfThem[]
      /** How often it came in the time that is told. */
      readonly now: (course: Course) => number
      readonly came: Pick<Course, 'hours'> | null
      readonly kindCalled: (event: ProjectEvent) => string | undefined
    },
  ): CalledGroup & { readonly byFew: string | null } => {
    const its = those(group.total).filter(({ course }) => now(course) > 0)
    const few = its.flatMap((one) => {
      const by = group.inOrder ? null : ByFew.of(one.course, came)
      return by === null ? [] : [{ one, by }]
    })
    const [most] = few.toSorted((one, other) => other.by.most - one.by.most)
    if (most === undefined || its.length - few.length < FEWEST_OTHERS) {
      return { ...group, byFew: null }
    }
    const gone = new Set(few.map(({ one }) => one.event.join('\n')))
    const isLeft = (event: ProjectEvent): boolean => !gone.has(event.join('\n'))
    const names = few.map(({ one }) => kindCalled(one.event) ?? one.is.name)
    return {
      ...group,
      holds: group.holds.map((one) => ({ ...one, events: one.events.filter(isLeft) })),
      total: group.total.filter(isLeft),
      byFew: ByFew.says(names, now(Course.sum(few.map(({ one }) => one.course))), most.by),
    }
  },
} as const
