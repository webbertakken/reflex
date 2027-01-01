import type { ProjectEvent } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Courses } from './courses.ts'

const HOUR = 3_600_000
const HOURS = 24

/** How often each event came in each of the last 24 hours, whoever did it, and in the 24 before those. */
export type LastHours = {
  /** When the first of them began. The running one is the last. */
  readonly from: number
  /** From when on it is known at which hour everything came. */
  readonly knownFrom: number
  /** Of what people did themselves, their hours stand beside those of all. */
  readonly events: readonly {
    readonly event: ProjectEvent
    readonly hours: readonly number[]
    readonly byPeople: readonly number[]
    readonly before: readonly number[]
  }[]
}

export const LastHours = {
  in: (
    { daily, began, hoursKeptSince }: Pick<HappenedThere, 'daily' | 'began' | 'hoursKeptSince'>,
    { now }: Clock,
  ): LastHours => ({
    from: now - (now % HOUR) - (HOURS - 1) * HOUR,
    knownFrom: Math.max(began ?? now, hoursKeptSince ?? 0),
    events: Courses.of(daily).flatMap(({ event, by, course: { hours } }) => {
      // Of what came before those the hours are not kept.
      return hours.length === 0
        ? []
        : [
            {
              event,
              hours: hours.slice(-HOURS),
              byPeople: by.person.hours.slice(-HOURS),
              before: hours.slice(-2 * HOURS, -HOURS),
            },
          ]
    }),
  }),
} as const
