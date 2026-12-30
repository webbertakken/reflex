import { Day, ProjectEvent, type EventList } from '@reflex/counting'
import { BLANK, Called, HowBad, type EventNames } from '@reflex/messages'
import { EventsLately } from './events-lately.ts'
import type { Sql } from './sql.ts'

/** What did the most harm of all that the makers call bad, in the last 24 hours: docs/specs/006-counting/pulse.md. */
export type BadLately = {
  readonly name: string
  readonly count: number
  /** The one event that it is, or null of several. */
  readonly event: ProjectEvent | null
  /** Whether it is of the same kind as the number of the project, so that it is a share of that. */
  readonly isOfVital: boolean
  /** One in so many of that number was it, by which it stands before a problem or behind it: `HowBad`. */
  readonly among: number
  /** The day on which most of them came, for whoever asks why. */
  readonly day: Day
  /** How many of them ended well after all, and what these did, or null where its makers do not say. */
  readonly became: { readonly count: number; readonly says: string } | null
}

/** An event with more than this share of a name says better what came than the name does (default). */
const MOST = 1 / 2

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

type Counted = { readonly event: ProjectEvent; readonly count: number }

export const BadLately = {
  in: (sql: Sql, list: EventList) => {
    const { on, laterOn } = EventsLately.in(sql)

    return {
      /** Null when nothing of it came, or when nothing is called bad. */
      of: (
        now: number,
        names: EventNames,
        vital: { readonly events: readonly ProjectEvent[]; readonly count: number | null },
      ): BadLately | null => {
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
        const thereFor = {
          count: vital.count,
          kinds: new Set(vital.events.map(([category]) => category)),
        }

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
              kinds: events.map(([category]) => category),
              isLate: events.every(called.isLate),
            }
          })
          .filter(({ count }) => count > 0)
          .toSorted((one, other) => HowBad.first(thereFor)(one, other) || other.count - one.count)
        if (most === undefined) return null

        const { name, each, count, kinds } = most
        const only = each.find((one) => one.count > MOST * count)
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
          isOfVital: kinds.every((kind) => thereFor.kinds.has(kind)),
          among: HowBad.among({ ...most, count: said.count }, thereFor),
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
