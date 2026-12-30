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
  /** The day on which most of them came, for whoever asks why. */
  readonly day: Day
  /** How many of them ended well after all, and what these did, or null where its makers do not say. */
  readonly became: { readonly count: number; readonly says: string } | null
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
        /** How often each came since this hour of yesterday, and how many of those came today. */
        const lately = (events: readonly ProjectEvent[]) => {
          const [late, early] = [laterOn(today - 1, now, events), on(today, events)]
          return new Map(
            events.map((one, nth) => {
              const since = Number(early[nth])
              return [one, { count: Number(late[nth]) + since, since }]
            }),
          )
        }
        const cameOf = lately(those)
        const kinds = new Set(vital.map(([category]) => category))

        const [most] = bad
          .map(({ name, events }) => {
            const each = events.map((event): Counted => ({
              event,
              count: Number(cameOf.get(event)?.count),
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
        const said =
          only !== undefined && its !== undefined && (each.length === 1 || its.means !== null)
            ? {
                name: each.length === 1 ? name : its.name,
                count: only.count,
                event: only.event,
              }
            : { name, count, event: null }

        const since = sumOf(each.map(({ event }) => Number(cameOf.get(event)?.since)))
        const after = called.after(said.name)
        return {
          ...said,
          isOfVital,
          day: 2 * since >= count ? today : today - 1,
          became: after && {
            count: sumOf([...lately(all.filter(after.isIt)).values()].map((one) => one.count)),
            says: after.says,
          },
        }
      },
    }
  },
} as const
