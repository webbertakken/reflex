import {
  Change,
  Course,
  Day,
  type Compared,
  type Lately,
  type ProjectEvent,
  type SpanOfDays,
} from '@reflex/counting'
import { FactAt, type EventByDay, type HappenedThere } from '@reflex/ledger'
import { Called, type CalledEvent, type CalledGroup } from '@reflex/messages'
import { Version } from '@reflex/problems'
import { Count } from './count.ts'
import { capital, Handover } from './handover.ts'
import { HowMuch, type Turn } from './how-much.ts'
import { Times } from './times.ts'
import { Timings, type TimingThere } from './timings.ts'
import { say, type Wording } from './wording.ts'

const HOUR = 3_600_000

/** How many days a page can be about: a year goes by the week, and is held against nothing. */
export type DaysOfPage = SpanOfDays | 365

const YEAR = 365

export const SPANS = [
  [1, 'Today'],
  [7, '7 days'],
  [30, '30 days'],
  [YEAR, 'A year'],
] as const satisfies readonly (readonly [DaysOfPage, string])[]

const WHO = [
  ['person', 'Persons'],
  ['pipeline', 'Pipelines'],
  ['agent', 'Agents'],
] as const

/** A line shows so many days, or as many as there are. */
const LINE = 30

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
  /** The last days, of which the running one is the last. */
  readonly days: readonly number[]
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
  /** The last days, of which the running one is the last, and when it began among those. */
  readonly days: readonly number[]
  readonly beganDaysAgo: number
  /** The problems that began on that day as well, the first one first. */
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
  readonly days: readonly number[]
  /** Whether nothing came of it, neither in this span nor in the one before it. */
  readonly isQuiet: boolean
  /** All of its names in their order, where each follows on the one before it, or null. */
  readonly steps: readonly NamedCount[] | null
}

/** The versions that came out on one day. */
export type Release = {
  readonly daysAgo: number
  /** The name of the version, or how many there were. */
  readonly says: string
}

/** A problem that began on the day of a change. Nobody knows whether it belongs to that. */
export type BeganThen = { readonly number: number; readonly says: Wording }

/** How much persons did, and how many errors came meanwhile. */
export type ErrorsBeside = {
  readonly persons: HeldAgainst & { readonly days: readonly number[] }
  readonly errors: HeldAgainst & {
    readonly days: readonly number[]
    /** What came of them, when they changed beyond their usual swing. */
    readonly verdict: Verdict | null
  }
}

/** What stands above every page of what happens. */
export type HappenedHead = {
  readonly project: string
  readonly span: DaysOfPage
  readonly says: Wording
  readonly below: Wording
  readonly until: Wording
  readonly times: readonly InSpan[]
}

const ORDER: readonly Verdict[] = ['worse', 'better', 'neither']

const NAME_OF_SPAN: Readonly<Record<DaysOfPage, string>> = {
  1: 'today',
  7: '7 days',
  30: '30 days',
  365: 'a year',
}

const SAYS_SPAN: Readonly<Record<DaysOfPage, readonly [alone: string, beside: string]>> = {
  1: ['Today', 'beside yesterday'],
  7: ['In the last 7 days', 'beside the 7 before'],
  30: ['In the last 30 days', 'beside the 30 before'],
  365: ['In the last year', 'by the week'],
}

/** An event of the last year, and all that is said of it. */
type One = {
  readonly event: ProjectEvent
  readonly at: string
  readonly by: EventByDay['by']
  readonly course: Course
  readonly compared: Compared
  readonly is: CalledEvent
}

type GroupThere = HappenedGroup & { readonly course: Course }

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

/** So many days are held against as many before them, for whatever is told of a page. */
const held = (span: DaysOfPage): SpanOfDays => (span === YEAR ? LINE : span)

const heldAgainst = (course: Lately, span: DaysOfPage): HeldAgainst => {
  const { now, was } = Change.of(course, held(span))
  const [counts, how] = [`${Count.inDigits(now)}, was ${Count.inDigits(was)}`, HowMuch.of(now, was)]
  const turn = HowMuch.turn(now, was)
  return { now, was, says: how === null ? counts : `${counts}, ${how}`, turn }
}

const alone = (course: Lately & Partial<Course>, span: DaysOfPage): HeldAgainst => {
  const now = (span === YEAR && course.year ? course.year : course.days.slice(-span)).reduce(
    (sum, count) => sum + count,
    0,
  )
  return { now, was: null, says: Count.inDigits(now), turn: null }
}

/** All that is said of what happens in a project in these days, for whichever page tells it. */
export const Happenings = {
  of: (
    project: string,
    { daily, names, versions, since, problems, errors }: HappenedThere,
    span: DaysOfPage,
    now: number,
    /** From which day on all of it was counted, where a part of it began later than the first. */
    allSince: Day | null = since,
  ) => {
    const called = Called.by(names)
    const today = Day.of(new Date(now))
    const began = since ?? today

    /** What was counted from its first day on is held against nothing before both spans were seen whole. */
    const isWhole = allSince ?? today
    const from = isWhole + 2 * span
    const isEarly = (days: DaysOfPage): boolean => days === YEAR || isWhole > today - 2 * days
    const counted = (course: Course, days = span): HeldAgainst =>
      isEarly(days) ? alone(course, days) : heldAgainst(course, days)

    const line = Math.min(LINE, today - began + 1)
    const inLine = ({ days, year }: Course): readonly number[] =>
      span === YEAR ? year.slice(-Math.ceil((today - began + 1) / 7)) : days.slice(-line)

    const all: readonly One[] = daily.map(({ event, by }) => {
      const course = Course.sum(Object.values(by))
      const compared = Change.of(course, held(span))
      return { event, at: addressOf(event), by, course, compared, is: called.event(event) }
    })

    /** Those that say something by themselves, unlike a range of a timing. */
    const bySelf = all.filter(({ event }) => !called.isOfTiming(event))

    const dateOf = (daysAgo: number): string => Times.name({ day: today - daysAgo }, now)

    const beginning = (daysAgo: number): Pick<Changed, 'began' | 'since'> => {
      const [when, short] =
        daysAgo === 0 ? ['today', 'today'] : [`on ${dateOf(daysAgo)}`, dateOf(daysAgo)]
      const out = Version.outBy(Day.begins(today - daysAgo), versions)
      const [only] = out
      if (only === undefined) {
        return {
          began: say`It began ${when}. No version came out then.`,
          since: say`since ${short}`,
        }
      }
      if (out.length > 1) {
        const many = Count.of(out.length, 'version')
        return { began: say`It began ${when}, when ${many} came out.`, since: say`since ${short}` }
      }
      const version = { is: 'version', text: only.name } as const
      return {
        began: say`It began ${when}, when ${version} came out.`,
        since: say`since ${version}`,
      }
    }

    /** On which of the last days something came out, the first one first. */
    const releases = Array.from(
      Map.groupBy(
        span === YEAR ? [] : versions,
        ({ cameOut }) => today - Day.of(new Date(cameOut)),
      ),
      ([daysAgo, out]): Release => ({
        daysAgo,
        says: out.length === 1 ? String(out[0]?.name) : Count.of(out.length, 'version'),
      }),
    ).filter(({ daysAgo }) => daysAgo < line - 1)

    const askAt = (event: ProjectEvent, daysAgo: number): string =>
      FactAt.address({ day: today - daysAgo, name: 'happened', event })

    const changedOf = ({ event, at, course, compared, is }: One): Changed => {
      const counts = heldAgainst(course, span)
      const how = HowMuch.of(compared.now, compared.was)
      const beganDaysAgo = Change.beganDaysAgo(course, held(span))
      return {
        project,
        verdict: verdictOf(is.more, compared),
        swings: Change.swings(compared),
        at,
        name: is.name,
        says: say`${capital(is.name)}${how === null ? `: ${counts.says}` : `, ${how}`}.`,
        means: is.means,
        counts,
        ...beginning(beganDaysAgo),
        days: inLine(course),
        beganDaysAgo,
        problems: problems
          .filter(({ first }) => Day.of(new Date(first)) === today - beganDaysAgo)
          .map((one) => ({ number: one.number, says: Handover.heading(one) })),
        releases,
        ask: beganDaysAgo === 0 ? null : askAt(event, beganDaysAgo),
      }
    }
    const furthest = isEarly(span)
      ? []
      : Change.among(bySelf, ({ compared }) => compared).map(changedOf)
    const changed = inOrder(furthest)
    const verdicts = new Map(changed.map(({ at, verdict }) => [at, verdict]))

    const named = (name: string, events: readonly One[]): NamedCount => {
      const [first, ...others] = events
      const at = others.length === 0 && first !== undefined ? first.at : null
      const course = Course.sum(events.map((one) => one.course))
      const verdict = (at !== null && verdicts.get(at)) || null
      return { project, name, at, verdict, days: inLine(course), ...counted(course) }
    }

    const byEvent = new Map(all.map((one) => [one.at, one]))
    const those = (events: readonly ProjectEvent[]): readonly One[] =>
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
        days: inLine(course),
        steps: isInOrder ? each : null,
      }
    }

    const groups = called.groups(all.map(({ event }) => event)).map(groupOf)

    const errorsBeside = (): ErrorsBeside | null => {
      if (span === YEAR || !errors.days.slice(-line).some((count) => count > 0)) return null
      const persons = Course.sum(bySelf.map(({ by }) => by.person))
      // On which day an error came is forgotten after 30.
      const counts =
        isEarly(span) || span === LINE ? alone(errors, span) : heldAgainst(errors, span)
      const [turned] =
        counts.was === null ? [] : Change.among([Change.of(errors, held(span))], (one) => one)
      return {
        persons: { ...counted(persons), days: inLine(persons) },
        errors: {
          ...counts,
          days: errors.days.slice(-line),
          verdict: turned === undefined ? null : verdictOf('bad', turned),
        },
      }
    }

    const within = (): string => {
      if (began === today) return 'today'
      return today - began + 1 >= span
        ? inThese.replace('In', 'in')
        : `since ${Times.name({ day: began }, now)}`
    }

    /** A longer time than the first that holds all there ever was would only say the same again. */
    const spans = SPANS.filter(([,], nth) => today - began >= (SPANS[nth - 1]?.[0] ?? 0))

    const hour = new Date(now - (now % HOUR)).toISOString().slice(11, 16)
    const [inThese, beside] = SAYS_SPAN[span]
    return {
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
      inThese: say`${inThese}, ${beside}.`,

      /** How much of all this persons did, or null when no error came lately. */
      besideErrors: errorsBeside(),

      /** As in `7 days can be compared from 12 January on.` */
      canBeCompared:
        span === YEAR
          ? say`A year is held against nothing.`
          : say`${NAME_OF_SPAN[span]} can be compared from ${Times.name({ day: from }, now)} on.`,

      /** As in `in the last 7 days`, or since when, for a project that is younger. */
      within: within(),

      until: isEarly(1)
        ? say`Days are in UTC.`
        : say`Days are in UTC. Today is counted until ${hour}, and so is the day that it stands beside.`,

      times: (course: Course): readonly InSpan[] =>
        spans.map(([days, name]) => ({ span: days, name, ...counted(course, days) })),

      who: (events: readonly One[]): readonly Doer[] =>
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
