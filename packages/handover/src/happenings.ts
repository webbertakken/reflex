import { Change, Course, Day, type Compared, type ProjectEvent } from '@reflex/counting'
import { FactAt, type EventByDay, type HappenedThere } from '@reflex/ledger'
import { Called, type CalledEvent, type CalledGroup } from '@reflex/messages'
import { Version } from '@reflex/problems'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, Handover } from './handover.ts'
import { HowMuch, type Turn } from './how-much.ts'
import { Stretch, type DaysOfPage } from './stretch.ts'
import { Timings, type TimingThere } from './timings.ts'
import { say, type Wording } from './wording.ts'

export type { DaysOfPage } from './stretch.ts'

const YEAR = 365

export const SPANS = [
  [1, '24 hours'],
  [7, '7 days'],
  [30, '30 days'],
  [YEAR, 'A year'],
] as const satisfies readonly (readonly [DaysOfPage, string])[]

const WHO = [
  ['person', 'People'],
  ['agent', 'Agents'],
  ['pipeline', 'Automatic'],
] as const

/** What more or less of something is, by what its makers say. */
export type Verdict = 'worse' | 'better' | 'neither'

/** How often something came in the span and in the one before it. */
export type HeldAgainst = {
  readonly now: number
  /** Null while nothing was counted yet at that time. */
  readonly was: number | null
  /** As in `150, was 33, 4.5 times as often`. */
  readonly says: string
  /** The same in a word or two, or null while there is nothing to hold it against. */
  readonly turn: Turn | null
}

/** How often something came in one of the spans that a page can be about. */
export type InSpan = HeldAgainst & { readonly span: DaysOfPage; readonly name: string }

/** How much of it one of those who do things did. */
export type Doer = HeldAgainst & {
  readonly doer: (typeof WHO)[number][0]
  readonly name: string
}

/** What came under one name. */
export type NamedCount = HeldAgainst & {
  readonly project: string
  readonly name: string
  /** The address of an event behind that of the page, or null of several together. */
  readonly at: string | null
  /** What came of it, when it changed. */
  readonly verdict: Verdict | null
  /** How often it came in each of the last hours, days or weeks. */
  readonly each: readonly number[]
}

export type Changed = {
  readonly project: string
  readonly verdict: Verdict
  /** How many times its usual swing it went. */
  readonly swings: number
  readonly at: string
  readonly name: string
  /** As in `The receiver was asleep, 4.5 times as often.` */
  readonly says: Wording
  readonly means: string | null
  readonly counts: HeldAgainst
  readonly began: Wording
  /** The same in short, as in `since 2.8.0`. */
  readonly since: Wording
  /** How often it came in each of the last hours, days or weeks, and how long ago that began among those. */
  readonly each: readonly number[]
  /** The same hours of the day before, or null where nothing stands beside each. */
  readonly before: readonly number[] | null
  readonly beganAgo: number
  /** The problems that began then as well, the first one first. */
  readonly problems: readonly BeganThen[]
  /** What came out in its project on those days. */
  readonly releases: readonly Release[]
  /** The fact of that day, behind the project: there somebody can ask why. */
  readonly ask: string | null
}

export type HappenedGroup = HeldAgainst & {
  readonly name: string
  readonly means: string | null
  /** The addresses of all events in it. */
  readonly events: readonly string[]
  /** The addresses of those that its number counts. */
  readonly total: readonly string[]
  /** Which of its names the number counts, or null when that is all of them. */
  readonly counts: readonly string[] | null
  /** Those of which something came, in the order of their makers. */
  readonly holds: readonly NamedCount[]
  /** The names of others that came in the year, and not in this span. */
  readonly silent: readonly string[]
  /** What came of each of its events that changed, the worst first. */
  readonly changed: readonly Verdict[]
  readonly each: readonly number[]
  /** Whether nothing came of it, neither in this span nor in the one before it. */
  readonly isQuiet: boolean
  /** All of its names in their order, where each follows on the one before it, or null. */
  readonly steps: readonly NamedCount[] | null
}

/** The versions that came out in one hour or on one day. */
export type Release = {
  /** So many hours or days before the last one. */
  readonly ago: number
  /** The name of the version, or how many there were. */
  readonly says: string
}

/** A problem that began on the day of a change. Nobody knows whether it belongs to that. */
export type BeganThen = { readonly number: number; readonly says: Wording }

/** How much persons did, and how many errors came meanwhile. */
export type ErrorsBeside = {
  readonly persons: HeldAgainst & { readonly each: readonly number[] }
  readonly errors: HeldAgainst & {
    readonly each: readonly number[]
    /** What came of them, when they changed beyond their usual swing. */
    readonly verdict: Verdict | null
  }
}

/** What stands above every page of what happens. */
export type HappenedHead = {
  readonly project: string
  readonly span: DaysOfPage
  /** What the first and the last of its hours, days or weeks are called. */
  readonly ends: readonly [from: string, to: string]
  readonly says: Wording
  readonly below: Wording
  readonly until: Wording
  readonly times: readonly InSpan[]
}

const ORDER: readonly Verdict[] = ['worse', 'better', 'neither']

/** An event of the last year, and all that is said of it. */
export type OneThere = {
  readonly event: ProjectEvent
  readonly at: string
  readonly by: EventByDay['by']
  readonly course: Course
  readonly compared: Compared
  readonly is: CalledEvent
}

export type GroupThere = HappenedGroup & { readonly course: Course }

/** Where an event is, behind the page of what happens. */
export const addressOf = (event: ProjectEvent): string =>
  event.map((word) => encodeURIComponent(String(word))).join('/')

const verdictOf = (more: CalledEvent['more'], { now, was }: Compared): Verdict => {
  if (more === null) return 'neither'
  return now > was === (more === 'good') ? 'better' : 'worse'
}

const TURNS = ['worse', 'better', null] as const

const inTurn = ({ told }: TimingThere): number => TURNS.indexOf(told.verdict)

const isQuiet = ({ now, was }: HeldAgainst): boolean => now === 0 && !was

const byCount = (one: HeldAgainst, other: HeldAgainst): number => other.now - one.now

/** What got worse, then what got better, then the rest, each as they stood. */
const inOrder = (changed: readonly Changed[]): readonly Changed[] =>
  ORDER.flatMap((verdict) => changed.filter((one) => one.verdict === verdict))

const heldAgainst = ({ now, was }: Pick<Compared, 'now' | 'was'>): HeldAgainst => {
  const [counts, how] = [`${Count.inDigits(now)}, was ${Count.inDigits(was)}`, HowMuch.of(now, was)]
  const turn = HowMuch.turn(now, was)
  return { now, was, says: how === null ? counts : `${counts}, ${how}`, turn }
}

const alone = (now: number): HeldAgainst => ({
  now,
  was: null,
  says: Count.inDigits(now),
  turn: null,
})

/** All that is said of what happens in a project in these days, for whichever page tells it. */
export const Happenings = {
  of: (
    project: string,
    { daily, names, versions, began, problems, errors }: HappenedThere,
    span: DaysOfPage,
    clock: Clock,
    /** From when on all of it was counted, where a part of it began later than the first. */
    wholeFrom: number | null = began,
  ) => {
    const called = Called.by(names)
    const stretch = Stretch.of({ began, wholeFrom }, span, clock)
    const { isEarly, isByHour, each: inLine } = stretch
    const today = Day.of(new Date(clock.now))
    const firstDay = Day.of(new Date(began ?? clock.now))

    const counted = (course: Course, days = span): HeldAgainst =>
      isEarly(days)
        ? alone(stretch.alone(course, days))
        : heldAgainst(stretch.compared(course, days))

    const all: readonly OneThere[] = daily.map(({ event, by }) => {
      const course = Course.sum(Object.values(by))
      const compared = stretch.compared(course, span)
      return { event, at: addressOf(event), by, course, compared, is: called.event(event) }
    })

    /** Those that say something by themselves, unlike a range of a timing. */
    const bySelf = all.filter(({ event }) => !called.isOfTiming(event))

    const HOUR = 3_600_000

    /** What came out by the time at which the column of so long ago began. */
    const outAt = (ago: number) => {
      const from = stretch.begins(ago)
      return isByHour
        ? versions.filter(({ cameOut }) => cameOut >= from - HOUR && cameOut < from + HOUR)
        : Version.outBy(from, versions)
    }

    const beginning = (ago: number): Pick<Changed, 'began' | 'since'> => {
      const [when, since] = [stretch.at(ago), stretch.since(ago)]
      const out = outAt(ago)
      const [only] = out
      if (only === undefined) {
        return {
          began: say`It began ${when}. No version came out then.`,
          since: say`${since}`,
        }
      }
      if (out.length > 1) {
        const many = Count.of(out.length, 'version')
        return { began: say`It began ${when}, when ${many} came out.`, since: say`${since}` }
      }
      const version = { is: 'version', text: only.name } as const
      return {
        began: say`It began ${when}, ${isByHour ? 'around the time that' : 'when'} ${version} came out.`,
        since: say`since ${version}`,
      }
    }

    /** In which of the last hours or days something came out, the first one first. */
    const columns = inLine(Course.sum([])).length
    const releases = Array.from(
      Map.groupBy(span === YEAR ? [] : versions, ({ cameOut }) => stretch.agoOf(cameOut)),
      ([ago, out]): Release => ({
        ago,
        says: out.length === 1 ? String(out[0]?.name) : Count.of(out.length, 'version'),
      }),
    ).filter(({ ago }) => ago >= 0 && ago < (isByHour ? columns : columns - 1))

    const askAt = (event: ProjectEvent, daysAgo: number): string =>
      FactAt.address({ day: today - daysAgo, name: 'happened', event })

    const ofOthers = Change.swingOfOthers(bySelf.map(({ compared }) => compared))

    /** All that is told of one event, of which something is to be said that began so long ago. */
    const told = ({ event, at, course, compared, is }: OneThere, beganAgo: number) => {
      const from = stretch.begins(beganAgo)
      const daysAgo = today - Day.of(new Date(from))
      return {
        project,
        swings: Change.swings(compared, ofOthers),
        at,
        name: is.name,
        means: is.means,
        counts: counted(course),
        each: inLine(course),
        before: stretch.before(course),
        beganAgo,
        problems: problems
          .filter(({ first }) =>
            isByHour
              ? first >= from - HOUR && first < from + HOUR
              : stretch.agoOf(first) === beganAgo,
          )
          .map((one) => ({ number: one.number, says: Handover.heading(one) })),
        releases,
        ask: daysAgo === 0 ? null : askAt(event, daysAgo),
      }
    }
    const changedOf = (one: OneThere): Changed => {
      const { compared, course, is } = one
      const how = HowMuch.of(compared.now, compared.was)
      const beganAgo = stretch.beganAgo(course)
      const { counts, ...its } = told(one, beganAgo)
      return {
        ...its,
        counts,
        verdict: verdictOf(is.more, compared),
        says: say`${capital(is.name)}${how === null ? `: ${counts.says}` : `, ${how}`}.`,
        ...beginning(beganAgo),
      }
    }
    const furthest = isEarly(span)
      ? []
      : Change.among(bySelf, ({ compared }) => compared).map(changedOf)
    const changed = inOrder(furthest)
    const verdicts = new Map(changed.map(({ at, verdict }) => [at, verdict]))

    const named = (name: string, events: readonly OneThere[]): NamedCount => {
      const [first, ...others] = events
      const at = others.length === 0 && first !== undefined ? first.at : null
      const course = Course.sum(events.map((one) => one.course))
      const verdict = (at !== null && verdicts.get(at)) || null
      return { project, name, at, verdict, each: inLine(course), ...counted(course) }
    }

    const byEvent = new Map(all.map((one) => [one.at, one]))
    const those = (events: readonly ProjectEvent[]): readonly OneThere[] =>
      events.map((event) => byEvent.get(addressOf(event))).filter((one) => one !== undefined)

    const groupOf = ({
      name,
      means,
      holds,
      total,
      counts,
      inOrder: isInOrder,
    }: CalledGroup): GroupThere => {
      const each = holds.map((one) => named(one.name, those(one.events)))
      const events = [...new Set(holds.flatMap((one) => one.events).map(addressOf))]
      const course = Course.sum(those(total).map((one) => one.course))
      const often = counted(course)
      return {
        name,
        means,
        course,
        events,
        total: total.map(addressOf),
        ...often,
        isQuiet: isQuiet(often),
        counts,
        holds: each.filter((one) => one.now > 0),
        silent: each.filter((one) => one.now === 0).map((one) => one.name),
        changed: changed.filter(({ at }) => events.includes(at)).map(({ verdict }) => verdict),
        each: inLine(course),
        steps: isInOrder ? each : null,
      }
    }

    const groups = called.groups(all.map(({ event }) => event)).map(groupOf)

    const errorsBeside = (): ErrorsBeside | null => {
      const its: Course = { ...errors, year: [] }
      if (span === YEAR || !inLine(its).some((count) => count > 0)) return null
      const persons = Course.sum(bySelf.map(({ by }) => by.person))
      // On which day an error came is forgotten after 30.
      const counts =
        isEarly(span) || span === 30
          ? alone(stretch.alone(its, span))
          : heldAgainst(stretch.compared(its, span))
      const [turned] =
        counts.was === null ? [] : Change.among([stretch.compared(its, span)], (one) => one)
      return {
        persons: { ...counted(persons), each: inLine(persons) },
        errors: {
          ...counts,
          each: inLine(its),
          verdict: turned === undefined ? null : verdictOf('bad', turned),
        },
      }
    }

    /** A longer time than the first that holds all there ever was would only say the same again. */
    const spans = SPANS.filter(([,], nth) => today - firstDay >= (SPANS[nth - 1]?.[0] ?? 0))

    return {
      stretch,

      told,

      /** The version that came out in the hour or on the day of so long ago, or null of none and of several. */
      versionsAround: (ago: number): Wording | null => {
        const [only, ...others] = outAt(ago)
        return only === undefined || others.length > 0 ? null : [{ is: 'version', text: only.name }]
      },

      all,
      changed,
      named,
      counted,
      isEarly: isEarly(span),

      groups: groups.filter(({ events }) => events.length > 0),

      /** Those that their makers named, also when nothing of them came in the last year. */
      groupNamed: (name: string): GroupThere | undefined => groups.find((one) => one.name === name),

      line: inLine,

      /** The times that a page can be about, of which none says the same as a shorter one. */
      spans,

      /** Those of all that say something by themselves. */
      bySelf,

      /** How long each thing takes, what got slower first, then what got faster, then what is furthest from good. */
      timings: (names.timings ?? [])
        .map((timing) =>
          Timings.of(project, timing, {
            span,
            isEarly,
            wasOf: (course, days) => stretch.compared(course, days).was,
            counted,
            line: inLine,
            courseOf: (events) => Course.sum(those(events).map((one) => one.course)),
          }),
        )
        .toSorted(
          (one, other) =>
            inTurn(one) - inTurn(other) ||
            other.distance - one.distance ||
            other.told.many - one.told.many,
        ),
      askAt,

      /** As in `In the last 7 days, beside the 7 before.` */
      inThese: say`${stretch.inWhole}`,

      /** How much of all this persons did, or null when no error came lately. */
      besideErrors: errorsBeside(),

      /** As in `It stands beside the 7 days before from 12 January on.` */
      canBeCompared:
        span === YEAR ? say`A year is held against nothing.` : say`It ${stretch.canBeCompared}.`,

      within: stretch.within,

      until: say`${stretch.until}`,

      times: (course: Course): readonly InSpan[] =>
        spans.map(([days, name]) => ({ span: days, name, ...counted(course, days) })),

      who: (events: readonly OneThere[]): readonly Doer[] =>
        WHO.map(([doer, name]) => ({
          doer,
          name,
          ...counted(Course.sum(events.map(({ by }) => by[doer]))),
        })).filter((one) => one.now > 0 || Number(one.was) > 0),

      releases,
    }
  },

  byCount,
  inOrder,
  isQuiet,
} as const

export type Happenings = ReturnType<typeof Happenings.of>
