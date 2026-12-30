import { Course, ProjectEvent } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { BLANK, Called, type CalledTogether, type EventNames } from '@reflex/messages'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { inALine } from './in-a-line.ts'
import { kindsOf } from './kinds.ts'
import { PageName } from './page-name.ts'

/** What is done is told of so many days, of which the running one is the last. */
const DAYS = 7

/** So many groups are shown, so many names in each, and so many that nobody used are named. */
const MOST = { groups: 8, names: 4, unused: 24 } as const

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
  /** The question that it answers, or null where its makers named no groups. */
  readonly means: string | null
  /** The most frequent first, or in their order where each follows on the one before it. */
  readonly holds: readonly Doing[]
  readonly isInOrder: boolean
  /** How many others came, or 0. */
  readonly others: number
}

export type Doings = {
  /** The first of it by who did it, or what is in it, as in `Turns 9, of which 6 by agents and 3 by people.` and `Notes 9, Tools 4.` */
  readonly says: string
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

const lastOf = (days: readonly number[]): number =>
  days.slice(-DAYS).reduce((sum, count) => sum + count, 0)

/** That a page was opened is told as what people came for, unless it is a step on the way to something. */
const isVisit = (event: ProjectEvent): boolean => ProjectEvent.visited(event) !== null

/** What its makers named, and nobody ever did. */
const unusedIn = (
  { names }: EventNames,
  isUsed: (event: ProjectEvent) => boolean,
): readonly string[] => {
  const free = names.filter(
    ({ name, more, events }) =>
      more !== 'bad' && !name.includes(BLANK) && events.every(([category]) => category !== 'visit'),
  )
  const all = free.map(({ name }) => name)
  // One type of what another name is for is not worth a word where that is told as a whole.
  const isOfAnother = (name: string) => all.some((one) => one !== name && name.startsWith(one))
  return free
    .filter(({ name, events }) => !events.some(isUsed) && !isOfAnother(name))
    .map(({ name }) => name)
}

/** How many came to the last step of those at the first. A step that was counted later than the next has too few. */
const throughOf = (steps: readonly Doing[]): string => {
  const [first = 0, last = 0] = [steps.at(0), steps.at(-1)].map((step) => step?.count)
  return last > first ? Count.inDigits(last) : `${Count.inDigits(last)} of ${Count.inDigits(first)}`
}

/**
 * Those that somebody can have come through. A step before one to which more came was counted later
 * than that, and would say that nobody took it.
 */
const takenOf = (steps: readonly Doing[]): readonly Doing[] =>
  steps.filter(({ count }, nth) => nth === 0 || steps.slice(nth).every((one) => one.count <= count))

const BY: Readonly<Record<DoerOf, string>> = {
  person: 'by people',
  agent: 'by agents',
  pipeline: 'automatic',
}

/** As in `Turns 2,317, of which 1,753 by agents and 564 by people.` */
const byWhomOf = ({ name, count, by }: DoingsInGroup): string | null => {
  const each = DOERS.filter((doer) => by[doer] > 0)
    .toSorted((one, other) => by[other] - by[one])
    .map((doer) => `${Count.inDigits(by[doer])} ${BY[doer]}`)
  return each.length < 2
    ? null
    : `${capital(name)} ${Count.inDigits(count)}, of which ${each.slice(0, -1).join(', ')} and ${each.at(-1)}.`
}

/** What people, agents and the project itself do in it: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const Doings = {
  /** Null where nothing but visits came in these days. */
  of: ({ daily, names }: Pick<HappenedThere, 'daily' | 'names'>): Doings | null => {
    const called = Called.by(names)
    const kindOf = PageName.ofKind(names)

    const lately = daily.map(({ event, by }) => ({
      event,
      by: {
        person: lastOf(by.person.days),
        agent: lastOf(by.agent.days),
        pipeline: lastOf(by.pipeline.days),
      },
    }))
    const done = (events: readonly ProjectEvent[]): ByDoers =>
      together(lately.filter(({ event }) => events.includes(event)).map(({ by }) => by))
    const doingOf = ({ name, events }: Pick<CalledTogether, 'name' | 'events'>): Doing => {
      const by = done(events)
      return { name: capital(name), by, count: countOf(by) }
    }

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

    const came = called
      .groups(daily.map(({ event }) => event))
      .map(({ name, means, holds, total, inOrder }): DoingsInGroup => {
        // What is bad stands by the hour, and how long something took beside what is good.
        const those = holds.filter(
          ({ more, events }) =>
            inOrder ||
            (more !== 'bad' && !events.every(called.isOfTiming) && !events.every(isVisit)),
        )
        const steps = those.map(doingOf)
        const shown = inOrder ? takenOf(steps) : kindsIn(those)
        const its = doingOf({ name, events: total })
        return {
          ...its,
          often: inOrder ? throughOf(steps) : Count.inDigits(its.count),
          // By its name it has a page, so that stays as its makers wrote it.
          name,
          means,
          holds: inOrder ? shown : shown.slice(0, MOST.names),
          isInOrder: inOrder,
          others: inOrder ? 0 : Math.max(0, shown.length - MOST.names),
        }
      })
      .filter(({ holds }) => holds.some(({ count }) => count > 0))
    if (came.length === 0) return null

    const all = together(lately.filter(({ event }) => !isVisit(event)).map(({ by }) => by))
    const doers = DOERS.filter((doer) => all[doer] > 0)
    const used = new Set(
      daily
        .filter(({ by }) => Object.values(by).some((course) => Course.inYear(course) > 0))
        .flatMap(({ event }) => [JSON.stringify(event), JSON.stringify(event.slice(0, 2))]),
    )
    const unused = unusedIn(names, (event) => used.has(JSON.stringify(event)))
    return {
      says:
        came.map(byWhomOf).find((one) => one !== null) ??
        inALine(came.map(({ name, often }) => `${capital(name)} ${often}`)),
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
