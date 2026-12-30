import { Day, ProjectEvent, type EventList } from '@reflex/counting'
import { BLANK, Called, HowBad, type EventNames } from '@reflex/messages'
import { EventsLately } from './events-lately.ts'
import { LeftEvents, type LeftEvent } from './left-events.ts'
import type { Sql } from './sql.ts'
import type { WhyInNews } from './whys.ts'

/** What its makers call bad, in the last 24 hours: docs/specs/006-counting/pulse.md. */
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
  /**
   * How many of them ended well after all, and what these did, or null where its makers do not say.
   * What the others did is null where they do not say that.
   */
  readonly became: {
    readonly count: number
    readonly says: string
    readonly others: string | null
  } | null
}

/** One event that hits enough to need a decision, with what somebody did about it. */
export type BadFelt = Omit<BadLately, 'event'> & {
  readonly event: ProjectEvent
  readonly left: LeftEvent | null
  /** What somebody asked about it last, on whichever day, or null when nobody did. */
  readonly asked: WhyInNews | null
}

/** An event with more than this share of a name says better what came than the name does (default). */
const MOST = 1 / 2

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

type Counted = { readonly event: ProjectEvent; readonly count: number }

type BadByName = {
  readonly name: string
  readonly each: readonly Counted[]
  readonly count: number
  readonly kinds: readonly string[]
  readonly isLate: boolean
}

type There = { readonly events: readonly ProjectEvent[]; readonly count: number | null }

export const BadLately = {
  in: (sql: Sql, list: EventList, askedOf: (event: ProjectEvent) => WhyInNews | null) => {
    const left = LeftEvents.in(sql)
    const inADay = (now: number, events: readonly ProjectEvent[]) =>
      EventsLately.inADay(sql, now, events)

    return {
      /** What did the most harm, or null when nothing of it came, and all that needs a decision. */
      of: (
        now: number,
        names: EventNames,
        vital: There,
      ): { readonly bad: BadLately | null; readonly felt: readonly BadFelt[] } => {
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
        if (those.length === 0) return { bad: null, felt: [] }

        const today = Day.of(new Date(now))
        const cameOf = inADay(now, those)
        const thereFor = {
          count: vital.count,
          kinds: new Set(vital.events.map(([category]) => category)),
        }
        const byHarm = bad
          .map(({ name, events }): BadByName => {
            const each = events.map((event) => ({ event, count: Number(cameOf.get(event)?.count) }))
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

        const told = (one: BadByName, event: ProjectEvent | null, name: string, count: number) => {
          const since = sumOf(one.each.map((its) => Number(cameOf.get(its.event)?.since)))
          const after = called.after(name)
          return {
            name,
            count,
            event,
            isOfVital: one.kinds.every((kind) => thereFor.kinds.has(kind)),
            among: HowBad.among({ ...one, count }, thereFor),
            day: 2 * since >= one.count ? today : today - 1,
            became: after && {
              count: sumOf(
                [...inADay(now, all.filter(after.isIt)).values()].map((its) => its.count),
              ),
              says: after.says,
              others: after.others,
            },
          }
        }

        const inShort = (one: BadByName): BadLately => {
          const { name, each, count } = one
          const only = each.find((its) => its.count > MOST * count)
          const its = only && called.event(only.event)
          return only !== undefined &&
            its !== undefined &&
            (each.length === 1 || its.means !== null)
            ? told(one, only.event, each.length === 1 ? name : its.name, only.count)
            : told(one, null, name, count)
        }

        const isFelt = ({ count, isOfVital }: BadLately): boolean =>
          isOfVital && vital.count !== null && HowBad.isFelt(count, vital.count)
        const [worst] = byHarm
        const felt = byHarm
          .filter(({ isLate }) => !isLate)
          .map(inShort)
          .filter(isFelt)
        return {
          bad: worst === undefined ? null : inShort(worst),
          // One event may stand under several names, and is asked about once.
          felt: [...new Map(felt.map((one) => [one.event, one])).values()].flatMap((one) =>
            one.event === null
              ? []
              : [{ ...one, event: one.event, left: left.of(one.event), asked: askedOf(one.event) }],
          ),
        }
      },
    }
  },
} as const
