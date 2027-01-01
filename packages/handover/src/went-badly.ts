import { Course, type ProjectEvent } from '@reflex/counting'
import type { BadFelt, HappenedThere } from '@reflex/ledger'
import { BLANK, Called, HowBad, type NameOfEvents, type ThereFor } from '@reflex/messages'
import { BadAsk } from './bad-ask.ts'
import { BadTold, type After } from './bad-told.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Courses } from './courses.ts'
import { addressOf } from './event-address.ts'
import { HowMuch } from './how-much.ts'
import type { LastHours } from './last-hours.ts'
import { MadeOf } from './made-of.ts'
import { Stretch } from './stretch.ts'
import { VitalSaid } from './vital-said.ts'
import { Waits } from './waits.ts'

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
  /**
   * What it is held against, as in `the day before 33`, or `37 % more often since 01:00` while only
   * those hours of the day before are known. Null until six of them are, and of too few.
   */
  readonly beside: string | null
  /** Which kinds of it came, as in `Cut off by a restart 187, Stopped by a quota 17`, or null without any. */
  readonly madeOf: string | null
  /** How long it held somebody up, or null where nobody tells, and where the top says it. */
  readonly waited: Waited | null
  /** How often it came in each hour. */
  readonly hours: readonly number[]
  /** Its address behind that of the page of what happens, or null of several events together. */
  readonly at: string | null
  /** Where somebody asks why, behind the project, or null of several events together. */
  readonly ask: string | null
  /** What became of it, or null where nobody says so. */
  readonly became: string | null
  /** What somebody decided about it, or that it waits for that. Then nobody is offered to ask why. */
  readonly stands: string | null
  /** As in `The most between 03:00 and 04:00`. */
  readonly when: string
}

/** How long those waited that were held up by one thing. */
export type Waited = {
  /** The longest of them, as in `up to 1 hour` and `over 4 hours`. */
  readonly longest: string
  /** What is so as a rule, as in `half of them took 2 minutes or less`, or null of too few. */
  readonly half: string | null
  /** How many of them were timed, where that is not nearly all of them, or null. */
  readonly timed: number | null
}

/**
 * What held people and agents up the longest. All who waited are never added up: that is longer than
 * the day, and nobody waited it.
 */
export type HeldUp = Waited & {
  readonly name: string
  /** As in `the day before up to 4 hours`, or null while nobody can tell. */
  readonly before: string | null
  /** Whose work that was, as in `agents 12 times, people 2 times`, or null where one did all. */
  readonly whose: string | null
}

/** A version, with how far on the clock it came out, from 0 to 1, and when. */
export type VersionOut = { readonly name: string; readonly place: number; readonly at: string }

/** The last 24 hours on one clock: what should not have happened, and what came out meanwhile. */
export type WentBadly = {
  /** What held somebody up the longest, or null where nobody tells how long anything lasted. */
  readonly held: HeldUp | null
  /** From when on it is known how long that was the day before, or null where it is, or never will be. */
  readonly heldKnownFrom: string | null
  /** What did the most harm first. */
  readonly rows: readonly BadHours[]
  /** Those that have no room, as in `Orphans: 3, Lent and lost: 1`, or null when these are all. */
  readonly more: string | null
  /** What came out meanwhile, the first one first, or none of so many that they say nothing. */
  readonly versions: readonly VersionOut[]
  /** What stands along the clock: every six hours, as in `23:00`. */
  readonly marks: readonly string[]
}

type Told = Pick<BadHours, 'count' | 'hours'> & {
  /** How often it came to people themselves. */
  readonly byPeople: number
  /** Null where nobody tells. */
  readonly waits: Waits | null
  /** The same in the 24 hours before. */
  readonly earlier: { readonly often: readonly number[]; readonly waits: Waits | null }
  readonly its: NameOfEvents
  readonly events: readonly ProjectEvent[]
  readonly keys: ReadonlySet<string>
  /** Those of them that came. */
  readonly cameAs: ReadonlySet<string>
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
  if (one.count !== other.count) {
    return one.count < other.count && one.cameAs.isSubsetOf(other.cameAs)
  }
  const isWithin = one.keys.isSubsetOf(other.keys)
  // Of two that count the same, the narrower one says better what it was.
  return (
    other.keys.isSubsetOf(one.keys) &&
    (!isWithin || (isForEveryType(one) && !isForEveryType(other)))
  )
}

/** Whose work was held up, by how often, the most first. */
const whoseOf = (rows: readonly Told[]): string | null => {
  const held = rows.filter(({ waits }) => waits !== null)
  const [all, people] = [
    sumOf(held.map(({ count }) => count)),
    sumOf(held.map(({ byPeople }) => byPeople)),
  ]
  if (people === 0 || people === all) return null
  return [
    { who: 'agents', times: all - people },
    { who: 'people', times: people },
  ]
    .toSorted((one, other) => other.times - one.times)
    .map(({ who, times }) => `${who} ${Count.of(times, 'time')}`)
    .join(', ')
}

/** The hour from which on nearly all of it was timed, or null where that is not so by now. */
const timedFrom = ({ hours, waits, earlier }: Told, from: number): number | null => {
  const each = [...earlier.often, ...hours]
  const timed = [...(earlier.waits?.timed ?? inHours([])), ...(waits?.timed ?? [])]
  const nth = each.findIndex(
    (count, hour) => count > 0 && Waits.isNearlyAll(timed.slice(hour), each.slice(hour)),
  )
  return nth < 0 ? null : from + (nth - HOURS) * HOUR
}

const byFurthest = (one: Waits, other: Waits): number => Waits.furthest(other) - Waits.furthest(one)

/** What it is held against, for a number without its other half says neither more nor less. */
const heldBefore = (
  told: readonly Told[],
  { from, knownFrom }: LastHours,
  clock: Clock,
): { readonly before: string | null; readonly knownFrom: string | null } => {
  const lasting = told.filter(({ its }) => its.lasts !== undefined)
  const untimed = lasting.filter(({ earlier }) => sumOf(earlier.often) > 0 && !earlier.waits?.isAll)
  const since = Math.max(knownFrom, ...untimed.map((one) => timedFrom(one, from) ?? 0))
  // The day before begins 47 hours before the running one.
  if (since > from - HOURS * HOUR) {
    const known = clock.hour(since + (2 * HOURS - 1) * HOUR)
    return {
      before: null,
      knownFrom: `How long anybody waited the day before is not known yet. It is from ${known} on.`,
    }
  }
  if (untimed.length > 0) return { before: null, knownFrom: null }
  const [longest] = lasting.flatMap(({ earlier }) => earlier.waits ?? []).toSorted(byFurthest)
  const before =
    longest === undefined
      ? 'the day before nobody was held up'
      : `the day before ${Waits.longest(longest)}`
  return { before, knownFrom: null }
}

/** What is told of it where it is held against what the project is there for. */
const harmOf = ({ count, events }: Told, called: ReturnType<typeof Called.by>) => ({
  count,
  kinds: events.map((event) => VitalSaid.kindOf(addressOf(event))),
  isLate: events.every(called.isLate),
})

const longOf = ({ waits }: Told): number => (waits === null ? 0 : Waits.together(waits))

const waitedOf = (waits: Waits): Waited => ({
  longest: Waits.longest(waits),
  half: Waits.half(waits),
  timed: waits.isAll ? null : sumOf(waits.timed),
})

/** In which hour there was most, as in `between 03:00 and 04:00`. */
const betweenOf = (hours: readonly number[], from: number, clock: Clock): string => {
  const worst = from + hours.indexOf(Math.max(...hours)) * HOUR
  return `between ${clock.time(worst)} and ${clock.time(worst + HOUR)}`
}

const shownOf = (
  { its, events, count, waits, hours }: Told,
  {
    kindsOf,
    after,
    beside,
    isSaid,
    stands,
  }: {
    readonly kindsOf: (events: readonly ProjectEvent[]) => Parameters<typeof MadeOf.of>[1]
    readonly after: After | null
    readonly beside: string | null
    /** Whether the top of the page says for how long. */
    readonly isSaid: boolean
    readonly stands: string | null
  },
  { from }: LastHours,
  clock: Clock,
): BadHours => {
  const [only, ...others] = events
  const made = MadeOf.of(its.name, kindsOf(events))
  const isOne = only !== undefined && others.length === 0
  return {
    name: its.name,
    means: its.means,
    count,
    beside,
    madeOf: made && MadeOf.says(made),
    waited: waits === null || isSaid ? null : waitedOf(waits),
    hours,
    at: isOne ? addressOf(only) : null,
    ask: isOne && stands === null ? BadTold.askAt(only, BadTold.dayOf(hours, from)) : null,
    became: BadTold.became(count, after),
    stands,
    when: `${count === 1 ? 'B' : 'The most b'}${betweenOf(hours, from, clock).slice(1)}`,
  }
}

const heldUpBy = (rows: readonly Told[], before: string | null): HeldUp | null => {
  const [longest] = rows
    .flatMap(({ its: { name }, waits }) => (waits === null ? [] : [{ name, waits }]))
    .toSorted((one, other) => byFurthest(one.waits, other.waits))
  return longest === undefined
    ? null
    : { name: longest.name, ...waitedOf(longest.waits), before, whose: whoseOf(rows) }
}

/** What should not happen, by the hour: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const WentBadly = {
  /** Null where its makers call nothing bad. */
  of: (
    last: LastHours,
    {
      daily,
      names,
      versions,
      began,
      hoursKeptSince,
      thereFor,
      felt = [],
    }: Pick<HappenedThere, 'daily' | 'names' | 'versions' | 'began' | 'hoursKeptSince'> & {
      readonly thereFor: ThereFor
      readonly felt?: readonly BadFelt[]
    },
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
    const waitsIn = (
      name: string | undefined,
      often: readonly number[],
      during: ReadonlyMap<string, readonly number[]>,
    ): Waits | null =>
      Waits.of(
        names.timings?.find((one) => one.name === name),
        often,
        (event) => during.get(JSON.stringify(event)) ?? [],
      )

    const stretch = Stretch.of(began, 1, clock, hoursKeptSince)
    const courses = new Map(
      Courses.of(daily).map(({ event, course }) => [JSON.stringify(event), course]),
    )
    const besideOf = ({ keys }: Told): string | null => {
      const course = Course.together([...keys].flatMap((key) => courses.get(key) ?? []))
      const { now, was, isNew } = stretch.compared(course, 1)
      if (stretch.isEarly(1) || isNew) return null
      const since = stretch.partly(course)
      if (since === null) return `the day before ${Count.inDigits(was)}`
      const how = HowMuch.of(now, was)
      return how && `${how} ${since}`
    }

    const standsOf = ({ keys }: Told): string | null => {
      const its = felt.find(({ event }) => keys.size === 1 && keys.has(JSON.stringify(event)))
      return its === undefined ? null : BadAsk.stands(its)
    }

    const afterOf = (name: string): After | null => {
      const after = called.after(name)
      if (after === null) return null
      const those = events.filter(({ event }) => after.isIt(event))
      return { ...after, count: sumOf(those.flatMap(({ hours }) => hours)) }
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
        return {
          its,
          events: those,
          keys,
          cameAs: new Set([...keys].filter((key) => sumOf(hoursOf.get(key) ?? []) > 0)),
          hours: often,
          count: sumOf(often),
          byPeople: sumOf([...keys].map(ofPeople)),
          waits: waitsIn(its.lasts, often, hoursOf),
          earlier: {
            often: oftenBefore,
            waits: waitsIn(its.lasts, oftenBefore, before),
          },
        }
      })
    if (all.length === 0) return null
    const told = all.filter((one) => !all.some((other) => isTypeOf(one, other)))

    const came = told.filter(({ count }) => count > 0)
    const rows = came
      .filter((one) => !came.some((other) => isSaidBy(one, other)))
      // Of what was only late that comes first which took the most of their time in all.
      .toSorted(
        (one, other) =>
          HowBad.first(thereFor)(harmOf(one, called), harmOf(other, called)) ||
          longOf(other) - longOf(one) ||
          other.count - one.count,
      )
    const others = rows.slice(mostRows)
    const out = versions.filter(({ cameOut }) => cameOut >= from)
    const earlier = heldBefore(told, last, clock)
    const held = heldUpBy(rows, earlier.before)
    return {
      held,
      heldKnownFrom: held && earlier.knownFrom,
      rows: rows.slice(0, mostRows).map((one) => {
        const about = {
          kindsOf,
          after: afterOf(one.its.name),
          beside: besideOf(one),
          isSaid: one.its.name === held?.name,
          stands: standsOf(one),
        }
        return shownOf(one, about, last, clock)
      }),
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
