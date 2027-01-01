import { Course, onceFor, ProjectEvent } from '@reflex/counting'
import type { EventByDay } from '@reflex/ledger'

const actionOf = ({ event: [category, action] }: EventByDay): string =>
  JSON.stringify([category, action])

const courseOf = ({ by, knownSince }: EventByDay): Course => ({
  ...Course.sum(Object.values(by)),
  knownSince,
})

/** What is told by other kinds since a moment: docs/specs/006-counting/changes.md, "What is compared". */
const toldAnewOf = (all: readonly EventByDay[]): Course['kindOf'] => {
  const gone = all.flatMap(({ leftAt }) => leftAt ?? [])
  // A page that is gone is no other word for one that came.
  if (gone.length === 0 || all.some(({ event }) => ProjectEvent.visited(event) !== null)) {
    return undefined
  }
  return {
    since: Math.max(...gone),
    many: gone.length === all.length ? 0 : all.length,
    all: Course.sum(all.map(courseOf)),
  }
}

/** An event with how often it came, whoever did it. */
export type WithCourse = EventByDay & { readonly course: Course }

/** How often each event came, whoever did it, and since when it is told as that. */
export const Courses = {
  /** Several parts of a page tell of the same events. */
  of: onceFor((daily: readonly EventByDay[]): readonly WithCourse[] => {
    const anew = new Map(
      [...Map.groupBy(daily, actionOf)].map(([action, all]) => [action, toldAnewOf(all)]),
    )
    return daily.map((one) => {
      const kindOf = anew.get(actionOf(one))
      return { ...one, course: { ...courseOf(one), ...(kindOf && { kindOf }) } }
    })
  }),
} as const
