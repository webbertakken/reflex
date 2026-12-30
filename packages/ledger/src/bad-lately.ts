import { Day, ProjectEvent, type EventList } from '@reflex/counting'
import { BLANK, Called, type EventNames } from '@reflex/messages'
import { EventsLately } from './events-lately.ts'
import type { Sql } from './sql.ts'

/** What came most of all that the makers call bad, in the last 24 hours: docs/specs/006-counting/pulse.md. */
export type BadLately = {
  readonly name: string
  readonly count: number
  /** The one event that it is, or null of several. */
  readonly event: ProjectEvent | null
  /** Whether it is of the same kind as the number of the project, so that it is a share of that. */
  readonly isOfVital: boolean
}

/** An event with this share of a name says better what came than the name does (default). */
const NEARLY_ALL = 0.8

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

type Counted = { readonly event: ProjectEvent; readonly count: number }

export const BadLately = {
  in: (sql: Sql, list: EventList) => {
    const { on, laterOn } = EventsLately.in(sql)

    return {
      /** Null when nothing of it came, or when nothing is called bad. */
      of: (now: number, names: EventNames, vital: readonly ProjectEvent[]): BadLately | null => {
        const called = Called.by(names)
        const all = ProjectEvent.all(list).filter((one) => !called.isOfTiming(one))
        const bad = names.names
          .filter(({ more, name }) => more === 'bad' && !name.includes(BLANK))
          .map(({ name, events }) => ({
            name,
            events: all.filter(([category, action, type]) =>
              events.some(
                (one) =>
                  one[0] === category && one[1] === action && (one.length < 3 || one[2] === type),
              ),
            ),
          }))
        const those = [...new Set(bad.flatMap(({ events }) => events))]
        if (those.length === 0) return null

        const today = Day.of(new Date(now))
        const [late, early] = [laterOn(today - 1, now, those), on(today, those)]
        const countOf = new Map(
          those.map((one, nth) => [one, Number(late[nth]) + Number(early[nth])]),
        )
        const kinds = new Set(vital.map(([category]) => category))

        const [most] = bad
          .map(({ name, events }) => {
            const each = events.map((event): Counted => ({
              event,
              count: Number(countOf.get(event)),
            }))
            return {
              name,
              each,
              count: sumOf(each.map(({ count }) => count)),
              isOfVital: events.every(([category]) => kinds.has(category)),
            }
          })
          .filter(({ count }) => count > 0)
          .toSorted(
            (one, other) =>
              Number(other.isOfVital) - Number(one.isOfVital) || other.count - one.count,
          )
        if (most === undefined) return null

        const { name, each, count, isOfVital } = most
        const only = each.find((one) => one.count >= NEARLY_ALL * count)
        const its = only && called.event(only.event)
        return only !== undefined && its !== undefined && (each.length === 1 || its.means !== null)
          ? {
              name: each.length === 1 ? name : its.name,
              count: only.count,
              event: only.event,
              isOfVital,
            }
          : { name, count, event: null, isOfVital }
      },
    }
  },
} as const
