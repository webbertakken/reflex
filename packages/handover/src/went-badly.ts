import type { ProjectEvent } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { BLANK, Called, type NameOfEvents, type TimingOfEvents } from '@reflex/messages'
import { BadTold, type After } from './bad-told.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { addressOf } from './happenings.ts'
import type { LastHours } from './last-hours.ts'
import { MadeOf } from './made-of.ts'

const HOUR = 3_600_000
const HOURS = 24

/** The clock has a mark every so many hours. */
const EVERY = 6

/** Of more versions than these nobody sees which one did it. */
const MOST_VERSIONS = 6

/** Something of which its makers say that more of it is bad, by the hour. */
export type BadHours = {
  readonly name: string
  readonly means: string
  readonly count: number
  /** How often it came in the 24 hours before those, or null until these are known. */
  readonly before: number | null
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
  /** Where somebody asks why, behind the project, or null of several events together. */
  readonly ask: string | null
  /** What became of it, or null where nobody says so. */
  readonly became: string | null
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
  /** As in `The day before it was about 9 hours`, or from when on that is known, or null where nobody can tell. */
  readonly before: string | null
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
  /** How many were timed in each hour. */
  readonly timed: readonly number[]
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
  /** In each hour, whether or not it was timed. */
  readonly often: readonly number[]
  /** The same in the 24 hours before. */
  readonly earlier: { readonly often: readonly number[]; readonly lasted: Lasted | null }
  readonly its: NameOfEvents
  readonly events: readonly ProjectEvent[]
  readonly keys: ReadonlySet<string>
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** What several counts by the hour come to together. */
const inHours = (counts: readonly (readonly number[])[]): readonly number[] =>
  Array.from({ length: HOURS }, (_, nth) => sumOf(counts.map((one) => one[nth] ?? 0)))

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

/** The hour from which on nearly all of it was timed, or null where that is not so by now. */
const timedFrom = ({ often, lasted, earlier }: Told, from: number): number | null => {
  const each = [...earlier.often, ...often]
  const timed = [...(earlier.lasted?.timed ?? inHours([])), ...(lasted?.timed ?? [])]
  const nth = each.findIndex(
    (count, hour) => count > 0 && sumOf(timed.slice(hour)) >= NEARLY_ALL * sumOf(each.slice(hour)),
  )
  return nth < 0 ? null : from + (nth - HOURS) * HOUR
}

/** What it is held against, for a number without its other half says neither more nor less. */
const beforeOf = (
  told: readonly Told[],
  { from, knownFrom }: LastHours,
  clock: Clock,
): string | null => {
  const lasting = told.filter(({ its }) => its.lasts !== undefined)
  const untimed = lasting.filter(
    ({ earlier }) => sumOf(earlier.often) > 0 && !earlier.lasted?.isAll,
  )
  const since = Math.max(knownFrom, ...untimed.map((one) => timedFrom(one, from) ?? 0))
  // The day before begins 47 hours before the running one.
  if (since > from - HOURS * HOUR) {
    return `The day before is known from ${clock.hour(since + (2 * HOURS - 1) * HOUR)} on`
  }
  if (untimed.length > 0) return null
  const those = lasting.flatMap(({ earlier }) => earlier.lasted ?? [])
  return those.length === 0
    ? 'The day before nobody was held up'
    : `The day before it was ${saidOf(those)}`
}

const longOf = ({ lasted }: Told): number => (lasted === null ? 0 : sumOf(lasted.hours))

/** In which hour there was most, as in `between 03:00 and 04:00`. */
const betweenOf = (hours: readonly number[], from: number, clock: Clock): string => {
  const worst = from + hours.indexOf(Math.max(...hours)) * HOUR
  return `between ${clock.time(worst)} and ${clock.time(worst + HOUR)}`
}

const shownOf = (
  { its, events, count, earlier, lasted, hours, often }: Told,
  {
    kindsOf,
    after,
  }: {
    readonly kindsOf: (events: readonly ProjectEvent[]) => Parameters<typeof MadeOf.of>[1]
    readonly after: After | null
  },
  { from, knownFrom }: LastHours,
  clock: Clock,
): BadHours => {
  const [only, ...others] = events
  const made = MadeOf.of(its.name, kindsOf(events))
  const isOne = only !== undefined && others.length === 0
  return {
    name: its.name,
    means: its.means,
    count,
    before: from - HOURS * HOUR >= knownFrom ? sumOf(earlier.often) : null,
    madeOf: made && MadeOf.says(made),
    lasted: lasted === null ? null : saidOf([lasted]),
    timed: lasted === null || lasted.isAll ? null : sumOf(lasted.timed),
    hours,
    at: isOne ? addressOf(only) : null,
    ask: isOne ? BadTold.askAt(only, BadTold.dayOf(often, from)) : null,
    became: BadTold.became(count, after),
    when: `${count === 1 ? 'B' : 'The most b'}${betweenOf(hours, from, clock).slice(1)}`,
  }
}

const heldUpBy = (
  rows: readonly Told[],
  before: string | null,
  { from }: LastHours,
  clock: Clock,
): HeldUp | null => {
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
    before,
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
    last: LastHours,
    { daily, names, versions }: Pick<HappenedThere, 'daily' | 'names' | 'versions'>,
    clock: Clock,
    /** So many have a row. */
    mostRows = 5,
  ): WentBadly | null => {
    const { from, events } = last
    const called = Called.by(names)
    const known: readonly ProjectEvent[] = daily.map(({ event }) => event)
    const byEvent = (kind: 'hours' | 'byPeople' | 'before') =>
      new Map(events.map((one) => [JSON.stringify(one.event), one[kind]]))
    const [hoursOf, peopleOf, before] = [byEvent('hours'), byEvent('byPeople'), byEvent('before')]
    const ofPeople = (key: string): number => sumOf(peopleOf.get(key) ?? [])
    const kindsOf = (those: readonly ProjectEvent[]) =>
      those.flatMap((event) => {
        const hours = hoursOf.get(JSON.stringify(event))
        const { name } = called.event(event)
        return hours === undefined ? [] : [{ name, event, count: sumOf(hours) }]
      })
    /** How long those lasted that were timed, by the timing with this name, or null without any. */
    const lastingOf = (
      name: string | undefined,
      often: readonly number[],
      during: ReadonlyMap<string, readonly number[]>,
    ): Lasted | null => {
      const timing = names.timings?.find((one) => one.name === name)
      if (timing === undefined) return null
      const each = timing.ranges.flatMap((range, nth) =>
        range.events.flatMap((event) => {
          const hours = during.get(JSON.stringify(event))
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
        timed,
        people: sumOf(each.map(({ people, middle }) => people * middle)),
        hours: inHours(each.map(({ hours, middle }) => hours.map((count) => count * middle))),
        isAll: sumOf(timed) >= NEARLY_ALL * sumOf(often),
        isOver: isOpen || sumOf(timed) < NEARLY_ALL * sumOf(often),
      }
    }

    const afterOf = (name: string): After | null => {
      const after = called.after(name)
      if (after === null) return null
      const those = events.filter(({ event }) => after.isIt(event))
      return { count: sumOf(those.flatMap(({ hours }) => hours)), says: after.says }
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
        const oftenIn = (during: ReadonlyMap<string, readonly number[]>) =>
          inHours([...keys].flatMap((key) => [during.get(key) ?? []]))
        const [often, oftenBefore] = [oftenIn(hoursOf), oftenIn(before)]
        const long = lastingOf(its.lasts, often, hoursOf)
        return {
          its,
          events: those,
          keys,
          // Until nearly all are timed, how often it came says more of when.
          hours: long?.isAll ? long.hours : often,
          often,
          count: sumOf(often),
          byPeople: sumOf([...keys].map(ofPeople)),
          lasted: long,
          earlier: {
            often: oftenBefore,
            lasted: lastingOf(its.lasts, oftenBefore, before),
          },
        }
      })
    if (all.length === 0) return null
    const told = all.filter((one) => !all.some((other) => isTypeOf(one, other)))

    const came = told.filter(({ count }) => count > 0)
    const rows = came
      .filter((one) => !came.some((other) => isSaidBy(one, other)))
      // What says how long it held somebody up comes first.
      .toSorted((one, other) => longOf(other) - longOf(one) || other.count - one.count)
    const others = rows.slice(mostRows)
    const out = versions.filter(({ cameOut }) => cameOut >= from)
    return {
      held: heldUpBy(rows, beforeOf(told, last, clock), last, clock),
      rows: rows
        .slice(0, mostRows)
        .map((one) => shownOf(one, { kindsOf, after: afterOf(one.its.name) }, last, clock)),
      more:
        others.length === 0
          ? null
          : others.map(({ its, count }) => `${its.name}: ${Count.inDigits(count)}`).join(', '),
      versions:
        out.length > MOST_VERSIONS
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
