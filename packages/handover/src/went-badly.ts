import type { ProjectEvent } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { BLANK, Called, type NameOfEvents, type TimingOfEvents } from '@reflex/messages'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { addressOf } from './happenings.ts'
import type { LastHours } from './last-hours.ts'
import { MadeOf } from './made-of.ts'

const HOUR = 3_600_000
const HOURS = 24

/** The clock has a mark every so many hours. */
const EVERY = 6

/** So many have a row, and of more versions than these nobody sees which one did it. */
const MOST = { rows: 5, versions: 6 } as const

/** Something of which its makers say that more of it is bad, by the hour. */
export type BadHours = {
  readonly name: string
  readonly means: string
  readonly count: number
  /** Which kinds of it came, as in `Cut off by a restart 187, Stopped by a quota 17`, or null without any. */
  readonly madeOf: string | null
  /** How long all of it lasted together, as in `about 14 hours`, or null where nobody tells. */
  readonly lasted: string | null
  /** How many of them were timed, where that is not nearly all of them, or null. */
  readonly timed: number | null
  /** How often it came in each hour, or how long it lasted where that is told. */
  readonly hours: readonly number[]
  /** Its address behind that of the page of what happens, or null of several events together. */
  readonly at: string | null
  /** As in `The most between 03:00 and 04:00`. */
  readonly when: string
}

/** What held people and agents up, in time and not in how often. */
export type HeldUp = {
  /** As in `about 14 hours`, added up over all who waited. */
  readonly lasted: string
  /** What took the most of it, and how much, as in `nearly all`, or null where there is but one. */
  readonly most: { readonly name: string; readonly lasted: string } | null
  /** As in `The most between 03:00 and 04:00`, or null until nearly all are timed. */
  readonly when: string | null
  /** Whose work that was, as in `agents about 12 hours, people about 2 hours`, or null where one did all. */
  readonly whose: string | null
}

/** A version, with how far on the clock it came out, from 0 to 1, and when. */
export type VersionOut = { readonly name: string; readonly place: number; readonly at: string }

/** The last 24 hours on one clock: what should not have happened, and what came out meanwhile. */
export type WentBadly = {
  /** How long all together were held up, or null where nobody tells how long anything lasted. */
  readonly held: HeldUp | null
  /** The most frequent first. */
  readonly rows: readonly BadHours[]
  /** Those that have no room, as in `Orphans: 3, Lent and lost: 1`, or null when these are all. */
  readonly more: string | null
  /** What came out meanwhile, the first one first, or none of so many that they say nothing. */
  readonly versions: readonly VersionOut[]
  /** What stands along the clock: every six hours, as in `23:00`. */
  readonly marks: readonly string[]
}

/** How long all of something lasted. */
type Lasted = {
  /** How many were timed. */
  readonly timed: number
  /** What people waited for themselves. */
  readonly people: number
  /** In each hour, in milliseconds. */
  readonly hours: readonly number[]
  /** Whether nearly all of it was timed. */
  readonly isAll: boolean
  /** Whether it was longer than that: some were not timed, or are only known to be over a bound. */
  readonly isOver: boolean
}

type Told = Pick<BadHours, 'count' | 'hours'> & {
  /** How often it came to people themselves. */
  readonly byPeople: number
  /** Null where nobody tells. */
  readonly lasted: Lasted | null
  readonly its: NameOfEvents
  readonly events: readonly ProjectEvent[]
  readonly keys: ReadonlySet<string>
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** What several counts by the hour come to together. */
const inHours = (counts: readonly (readonly number[])[]): readonly number[] =>
  Array.from({ length: HOURS }, (_, nth) => sumOf(counts.map((one) => Number(one[nth]))))

/** Whether it is one type of what another name is for, as `Orphans: Crane` is of `Orphans`. */
const isTypeOf = ({ its: { name } }: Told, { its: other }: Told): boolean =>
  name !== other.name && name.startsWith(other.name)

const isForEveryType = ({ its: { events } }: Told): boolean =>
  events.some(({ length }) => length < 3)

/** Whether another name counts the same things, and more of them or in better words. */
const isSaidBy = (one: Told, other: Told): boolean => {
  const isWithin = one.keys.isSubsetOf(other.keys)
  if (one.count !== other.count) return isWithin && one.count < other.count
  // Of two that count the same, the narrower one says better what it was.
  return (
    other.keys.isSubsetOf(one.keys) &&
    (!isWithin || (isForEveryType(one) && !isForEveryType(other)))
  )
}

const MINUTE = 60_000

/** This share of them has to be timed for their time to be that of all. */
const NEARLY_ALL = 0.9

/** An estimate by ranges, so in whole minutes or hours, as in `about 14 hours` and `over 3 hours`. */
const spanSaid = (span: number, how: 'about' | 'over'): string => {
  const [many, unit] = span < 1.5 * HOUR ? [span / MINUTE, 'minute'] : [span / HOUR, 'hour']
  return `${how} ${Count.of(Math.max(1, how === 'over' ? Math.floor(many) : Math.round(many)), unit)}`
}

const saidOf = (those: readonly Lasted[]): string =>
  spanSaid(
    sumOf(those.flatMap(({ hours }) => hours)),
    those.some(({ isOver }) => isOver) ? 'over' : 'about',
  )

/** Whose work was held up, the most first, by time where nearly all of it was timed and by how often until then. */
const whoseOf = (rows: readonly Told[], isAll: boolean): string | null => {
  const each = rows.flatMap(({ count, byPeople, lasted }) =>
    lasted === null
      ? []
      : [
          isAll
            ? { all: sumOf(lasted.hours), people: lasted.people }
            : { all: count, people: byPeople },
        ],
  )
  const all = sumOf(each.map((one) => one.all))
  const people = sumOf(each.map((one) => one.people))
  if (people === 0 || people === all) return null
  const says = (much: number) => (isAll ? spanSaid(much, 'about') : Count.of(much, 'time'))
  return [
    { who: 'agents', much: all - people },
    { who: 'people', much: people },
  ]
    .toSorted((one, other) => other.much - one.much)
    .map(({ who, much }) => `${who} ${says(much)}`)
    .join(', ')
}

/** How long something in this range took: most of it is near its shorter end, so by the geometric middle. */
const middleOf = ({ ranges }: TimingOfEvents, nth: number): number => {
  const from = ranges[nth - 1]?.upTo ?? 0
  const to = ranges[nth]?.upTo ?? from
  return from === 0 ? to / 2 : Math.sqrt(from * to)
}

const longOf = ({ lasted }: Told): number => (lasted === null ? 0 : sumOf(lasted.hours))

/** In which hour there was most, as in `between 03:00 and 04:00`. */
const betweenOf = (hours: readonly number[], from: number, clock: Clock): string => {
  const worst = from + hours.indexOf(Math.max(...hours)) * HOUR
  return `between ${clock.time(worst)} and ${clock.time(worst + HOUR)}`
}

const shownOf = (
  { its, events, count, lasted, hours }: Told,
  kindsOf: (events: readonly ProjectEvent[]) => Parameters<typeof MadeOf.of>[1],
  from: number,
  clock: Clock,
): BadHours => {
  const [only, ...others] = events
  const made = MadeOf.of(its.name, kindsOf(events))
  return {
    name: its.name,
    means: its.means,
    count,
    madeOf: made && MadeOf.says(made),
    lasted: lasted === null ? null : saidOf([lasted]),
    timed: lasted === null || lasted.isAll ? null : lasted.timed,
    hours,
    at: only === undefined || others.length > 0 ? null : addressOf(only),
    when: `${count === 1 ? 'B' : 'The most b'}${betweenOf(hours, from, clock).slice(1)}`,
  }
}

const heldUpBy = (rows: readonly Told[], from: number, clock: Clock): HeldUp | null => {
  const timed = rows.flatMap(({ its: { name }, lasted }) =>
    lasted === null ? [] : [{ name, lasted }],
  )
  const all = timed.map(({ lasted }) => lasted)
  const [first, ...others] = timed
  if (first === undefined) return null
  const isAll = all.every((one) => one.isAll)
  const mostOf = sumOf(first.lasted.hours) >= NEARLY_ALL * sumOf(all.flatMap(({ hours }) => hours))
  return {
    whose: whoseOf(rows, isAll),
    lasted: saidOf(all),
    most:
      others.length === 0
        ? null
        : {
            name: first.name,
            lasted: mostOf ? 'nearly all' : saidOf([first.lasted]),
          },
    when: isAll
      ? `The most ${betweenOf(inHours(all.map(({ hours }) => hours)), from, clock)}`
      : null,
  }
}

/** What should not happen, by the hour: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const WentBadly = {
  /** Null where its makers call nothing bad. */
  of: (
    { from, events }: LastHours,
    { daily, names, versions }: Pick<HappenedThere, 'daily' | 'names' | 'versions'>,
    clock: Clock,
  ): WentBadly | null => {
    const called = Called.by(names)
    const known: readonly ProjectEvent[] = daily.map(({ event }) => event)
    const hoursOf = new Map(events.map(({ event, hours }) => [JSON.stringify(event), hours]))
    const peopleOf = new Map(
      events.map(({ event, byPeople }) => [JSON.stringify(event), sumOf(byPeople)]),
    )
    const ofPeople = (key: string): number => Number(peopleOf.get(key))
    const kindsOf = (those: readonly ProjectEvent[]) =>
      those.flatMap((event) => {
        const hours = hoursOf.get(JSON.stringify(event))
        const { name } = called.event(event)
        return hours === undefined ? [] : [{ name, event, count: sumOf(hours) }]
      })
    /** How long those lasted that were timed, by the timing with this name, or null without any. */
    const lastingOf = (name: string | undefined, often: readonly number[]): Lasted | null => {
      const timing = names.timings?.find((one) => one.name === name)
      if (timing === undefined) return null
      const each = timing.ranges.flatMap((range, nth) =>
        range.events.flatMap((event) => {
          const hours = hoursOf.get(JSON.stringify(event))
          return hours === undefined
            ? []
            : [
                {
                  hours,
                  range,
                  middle: middleOf(timing, nth),
                  people: ofPeople(JSON.stringify(event)),
                },
              ]
        }),
      )
      const timed = inHours(each.map(({ hours }) => hours))
      if (sumOf(timed) === 0) return null
      const isOpen = each.some(({ hours, range }) => range.upTo === undefined && sumOf(hours) > 0)
      return {
        timed: sumOf(timed),
        people: sumOf(each.map(({ people, middle }) => people * middle)),
        hours: inHours(each.map(({ hours, middle }) => hours.map((count) => count * middle))),
        isAll: sumOf(timed) >= NEARLY_ALL * sumOf(often),
        isOver: isOpen || sumOf(timed) < NEARLY_ALL * sumOf(often),
      }
    }

    const all = names.names
      .filter(({ more, name }) => more === 'bad' && !name.includes(BLANK))
      .map((its): Told => {
        const those = its.events
          .flatMap((one) =>
            one.length === 3
              ? [one]
              : known.filter(([category, action]) => category === one[0] && action === one[1]),
          )
          // How long something took is told beside what is good for it.
          .filter((one) => !called.isOfTiming(one))
        const keys = new Set(those.map((one) => JSON.stringify(one)))
        const each = [...keys].flatMap((key) => {
          const hours = hoursOf.get(key)
          return hours === undefined ? [] : [{ hours, people: ofPeople(key) }]
        })
        const often = inHours(each.map(({ hours }) => hours))
        const long = lastingOf(its.lasts, often)
        return {
          its,
          events: those,
          keys,
          // Until nearly all are timed, how often it came says more of when.
          hours: long?.isAll ? long.hours : often,
          count: sumOf(often),
          byPeople: sumOf(each.map(({ people }) => people)),
          lasted: long,
        }
      })
    if (all.length === 0) return null
    const told = all.filter((one) => !all.some((other) => isTypeOf(one, other)))

    const came = told.filter(({ count }) => count > 0)
    const rows = came
      .filter((one) => !came.some((other) => isSaidBy(one, other)))
      // What says how long it held somebody up comes first.
      .toSorted((one, other) => longOf(other) - longOf(one) || other.count - one.count)
    const others = rows.slice(MOST.rows)
    const out = versions.filter(({ cameOut }) => cameOut >= from)
    return {
      held: heldUpBy(rows, from, clock),
      rows: rows.slice(0, MOST.rows).map((one) => shownOf(one, kindsOf, from, clock)),
      more:
        others.length === 0
          ? null
          : others.map(({ its, count }) => `${its.name}: ${Count.inDigits(count)}`).join(', '),
      versions:
        out.length > MOST.versions
          ? []
          : out.map(({ name, cameOut }) => ({
              name,
              place: (cameOut - from) / (HOURS * HOUR),
              at: clock.time(cameOut),
            })),
      marks: Array.from({ length: HOURS / EVERY }, (_, nth) =>
        clock.time(from + nth * EVERY * HOUR),
      ),
    }
  },
} as const
