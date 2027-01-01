import { Course, Day, ProjectEvent } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import {
  BLANK,
  Called,
  type CalledGroup,
  type CalledTogether,
  type EventNames,
} from '@reflex/messages'
import { ByFew } from './by-few.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Courses } from './courses.ts'
import { FirstCame } from './first-came.ts'
import { nounOf } from './group-answer.ts'
import { capital } from './handover.ts'
import { kindsOf } from './kinds.ts'
import { PageName } from './page-name.ts'
import { Share } from './share.ts'
import { Stretch } from './stretch.ts'
import { takenOf, throughOf } from './through.ts'

/** What is done in a tool is told of a day, as all else on its page, and in a site of so many days. */
const DAYS = 7

const HOURS = 24

/** So many groups are shown, so many names in each, and so many that nobody used are named. */
const MOST = { groups: 8, names: 4, unused: 3 } as const

const DOERS = ['person', 'agent', 'pipeline'] as const

export type DoerOf = (typeof DOERS)[number]

/** How often something was done, by who did it. */
export type ByDoers = { readonly [doer in DoerOf]: number }

export type Doing = {
  readonly name: string
  readonly count: number
  readonly by: ByDoers
}

/** The names that answer one question together. */
export type DoingsInGroup = Doing & {
  /** As in `1,200`, or `10 of 42` of steps, of which a sum would count who went on once for each. */
  readonly often: string
  /** What its number counts, as in `restarts`, or null where its name says so, or nobody does. */
  readonly of: string | null
  /** Who did how much of it, as in `people 15 %`, or none where all of it was done by the same. */
  readonly shares: readonly string[]
  /** The question that it answers, or null where its makers named no groups. */
  readonly means: string | null
  /** The most frequent first, or in their order where each follows on the one before it. */
  readonly holds: readonly Doing[]
  readonly isInOrder: boolean
  /** How many others came, or 0. */
  readonly others: number
  /** What one or two did over and over, which nothing here counts, or null without any. */
  readonly byFew: string | null
  /** How those that began have ended, and how many of them nobody told an end of, or null. */
  readonly ended: string | null
  /** What of it is told for a shorter time than the rest, a sentence for each. */
  readonly late: readonly string[]
}

export type Doings = {
  /** By who does something there, as in `What people and agents do`. */
  readonly title: string
  /** Of which time it is, as in `in 24 hours` and `since 28 December`. */
  readonly within: string
  /** The same for the pages of what happens. */
  readonly days: 1 | 7
  readonly groups: readonly DoingsInGroup[]
  /** The names of the groups that have no room, though something came of them. */
  readonly others: readonly string[]
  /** Who did something, where that was more than one of them. */
  readonly doers: readonly DoerOf[]
  /** What may be done and never was. */
  readonly unused: { readonly names: readonly string[]; readonly others: number } | null
}

const NOBODY: ByDoers = { person: 0, agent: 0, pipeline: 0 }

const together = (all: readonly ByDoers[]): ByDoers =>
  all.reduce(
    (sum, one) => ({
      person: sum.person + one.person,
      agent: sum.agent + one.agent,
      pipeline: sum.pipeline + one.pipeline,
    }),
    NOBODY,
  )

const countOf = ({ person, agent, pipeline }: ByDoers): number => person + agent + pipeline

/** How often something came in this time. */
const lastOf = ({ days, hours }: Course, span: 1 | 7): number =>
  (span === 1 ? hours.slice(-HOURS) : days.slice(-DAYS)).reduce((sum, count) => sum + count, 0)

/** Of fewer than these a share is no fact. */
const ENOUGH = 20

const WHO: Readonly<Record<DoerOf, string>> = {
  person: 'people',
  agent: 'agents',
  pipeline: 'automatic',
}

/** Who did how much of it, the most first. */
const sharesOf = ({ by, count }: Doing): readonly string[] => {
  const each = DOERS.filter((doer) => by[doer] > 0).toSorted((one, other) => by[other] - by[one])
  return count < ENOUGH || each.length < 2
    ? []
    : each.map((doer) => `${WHO[doer]} ${Share.says(by[doer] / count)}`)
}

/** That a page was opened is told as what people came for, unless it is a step on the way to something. */
const isVisit = (event: ProjectEvent): boolean => ProjectEvent.visited(event) !== null

/** Those that begin with another one. In their order each of them follows on the shortest that it begins with. */
const withAnotherInFront = (names: readonly string[]): ReadonlySet<string> => {
  const found = new Set<string>()
  let shortest: string | null = null
  for (const name of names.toSorted()) {
    if (shortest !== null && name !== shortest && name.startsWith(shortest)) found.add(name)
    else shortest = name
  }
  return found
}

/** What its makers named, and nobody ever did: first what they hope for. */
const unusedIn = (
  { names }: EventNames,
  isUsed: (event: ProjectEvent) => boolean,
  isOfTiming: (event: ProjectEvent) => boolean,
): readonly string[] => {
  const free = names.filter(
    ({ name, more, events }) =>
      more !== 'bad' &&
      !name.includes(BLANK) &&
      events.every(([category]) => category !== 'visit') &&
      !events.some(isOfTiming),
  )
  // One type of what another name is for is not worth a word where that is told as a whole.
  const ofAnother = withAnotherInFront(free.map(({ name }) => name))
  return free
    .filter(({ name, events }) => !events.some(isUsed) && !ofAnother.has(name))
    .toSorted((one, other) => Number(other.more === 'good') - Number(one.more === 'good'))
    .map(({ name }) => name)
}

/** As in `How they ended: Turns done 90, Turns that failed 7. The other 3 run still, or told no end.` */
const endedIn = (began: number, ends: readonly Doing[]): string | null => {
  const told = ends.filter(({ count }) => count > 0)
  if (told.length === 0) return null
  const rest = began - told.reduce((sum, { count }) => sum + count, 0)
  const each = told.map(({ name, count }) => `${name} ${Count.inDigits(count)}`).join(', ')
  // Some of those that ended can have begun before these days.
  const others =
    rest > 0
      ? ` The other ${rest === 1 ? 'one runs' : `${Count.inDigits(rest)} run`} still, or told no end.`
      : ''
  return `How they ended: ${each}.${others}`
}

const titleOf = ({ person, agent }: ByDoers): string => {
  if (person === 0) return 'What is done here'
  return agent === 0 ? 'What people do here' : 'What people and agents do'
}

/** What people, agents and the project itself do in it: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const Doings = {
  /** Null where nothing but visits came in these days. */
  of: (
    {
      daily,
      names,
      counts,
      people,
      began,
    }: Pick<HappenedThere, 'daily' | 'names' | 'counts' | 'people' | 'began'>,
    clock: Clock,
    span: 1 | 7,
  ): Doings | null => {
    const called = Called.by(names)
    const kindOf = PageName.ofKind(names)
    const today = Day.of(new Date(clock.now))

    const lately = new Map(
      daily.map(({ event, by }): [ProjectEvent, ByDoers] => [
        event,
        {
          person: lastOf(by.person, span),
          agent: lastOf(by.agent, span),
          pipeline: lastOf(by.pipeline, span),
        },
      ]),
    )
    const done = (events: readonly ProjectEvent[]): ByDoers =>
      together(
        [...new Set(events)].map((event) => lately.get(event)).filter((by) => by !== undefined),
      )
    const doingOf = ({ name, events }: Pick<CalledTogether, 'name' | 'events'>): Doing => {
      const by = done(events)
      return { name: capital(name), by, count: countOf(by) }
    }

    const courses = Courses.of(daily)
    const placeOf = new Map(courses.map((one, nth) => [one.event, { one, nth }]))
    /** In the order in which they stand there. */
    const allOf = (events: readonly ProjectEvent[]) =>
      [...new Set(events)]
        .map((event) => placeOf.get(event))
        .filter((place) => place !== undefined)
        .toSorted((one, other) => one.nth - other.nth)
        .map(({ one: { event, course } }) => ({
          event,
          course,
          get is() {
            return called.event(event)
          },
        }))
    const withoutFew = (group: CalledGroup) =>
      ByFew.apart(group, {
        those: allOf,
        now: (course) => lastOf(course, span),
        // Where agents do the work as well, nobody has to come for it.
        came: typeof counts === 'string' ? people && people.course : null,
        kindCalled: kindOf,
      })

    /** Of a question with one or two answers, such as where people come from, the kinds are the answer. */
    const kindsIn = (those: readonly CalledTogether[]): readonly Doing[] => {
      const each = those
        .map((one) => ({ ...doingOf(one), events: one.events }))
        .filter(({ count }) => count > 0)
        .toSorted((one, other) => other.count - one.count)
      const [first] = each
      const doings = each.map(({ name, count, by }) => ({ name, count, by }))
      if (first === undefined || each.length > 2) return doings
      const kinds = kindsOf(first, kindOf)
        .map(doingOf)
        .filter(({ count }) => count > 0)
        .toSorted((one, other) => other.count - one.count)
      const [only] = kinds
      // One kind says more than the whole that it is all of, where somebody has a word for it.
      const isTold = kinds.length > 1 || (each.length === 1 && only?.name !== first.name)
      return isTold ? kinds : doings
    }

    const known = daily.map(({ event }) => event)
    const endsOf = called.endsIn(known)
    const endedOf = (those: readonly CalledTogether[]): string | null => {
      const [ended] = those.flatMap(({ name, events }) => {
        const ends = endsOf(name).map(doingOf)
        return ends.length === 0 ? [] : [{ began: countOf(done(events)), ends }]
      })
      return ended === undefined ? null : endedIn(ended.began, ended.ends)
    }

    // Of a day everything is told by the hour, and what began within it is said there.
    const knownDays = Math.min(span, today - Day.of(new Date(began ?? clock.now)) + 1)
    const ofAll = Course.sum(courses.map(({ course }) => course))
    const lateOf = (total: readonly ProjectEvent[]): readonly string[] => {
      const course = Course.sum(allOf(total).map((one) => one.course))
      const late = FirstCame.late(course, ofAll, knownDays, clock.now)
      return late === null ? [] : [late]
    }

    const came = called
      .groups(known)
      .map(withoutFew)
      .map(({ name, means, holds, total, inOrder, called: noun, byFew }): DoingsInGroup => {
        // What is bad stands by the hour, and how long something took beside what is good.
        const free = holds.filter(
          ({ more, events }) =>
            inOrder ||
            (more !== 'bad' && !events.every(called.isOfTiming) && !events.every(isVisit)),
        )
        const steps = free.map(doingOf)
        const shown = inOrder ? takenOf(steps, ({ count }) => count) : kindsIn(free)
        const its = doingOf({ name, events: total })
        const of = inOrder ? null : nounOf(noun, its.count)
        // One more has a row of its own, for "1 more" takes as much room and says less.
        const most = shown.length === MOST.names + 1 ? shown.length : MOST.names
        return {
          ...its,
          often: inOrder ? throughOf(steps.map(({ count }) => count)) : Count.inDigits(its.count),
          of: of === null || name.toLowerCase().includes(of) ? null : of,
          shares: inOrder ? [] : sharesOf(its),
          byFew,
          // By its name it has a page, so that stays as its makers wrote it.
          name,
          means,
          holds: inOrder ? shown : shown.slice(0, most),
          isInOrder: inOrder,
          others: inOrder ? 0 : Math.max(0, shown.length - most),
          ended: endedOf(holds),
          late: inOrder
            ? steps.filter((one) => one.count > 0 && !shown.includes(one)).map(FirstCame.step)
            : lateOf(total),
        }
      })
      .filter(({ holds }) => holds.some(({ count }) => count > 0))
    if (came.length === 0) return null

    const byAll = done(known.filter((event) => !isVisit(event)))
    const doers = DOERS.filter((doer) => byAll[doer] > 0)
    const used = new Set(
      daily
        .filter(({ by }) => Object.values(by).some((course) => Course.inYear(course) > 0))
        .flatMap(({ event }) => [JSON.stringify(event), JSON.stringify(event.slice(0, 2))]),
    )
    const unused = unusedIn(names, (event) => used.has(JSON.stringify(event)), called.isOfTiming)
    return {
      title: titleOf(byAll),
      within: Stretch.of(began, span, clock).within,
      days: span,
      groups: came.slice(0, MOST.groups),
      others: came.slice(MOST.groups).map(({ name }) => name),
      doers: doers.length > 1 ? doers : [],
      unused:
        unused.length === 0
          ? null
          : {
              names: unused.slice(0, MOST.unused),
              others: Math.max(0, unused.length - MOST.unused),
            },
    }
  },
} as const
