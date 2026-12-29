import {
  Change,
  Course,
  Day,
  type Compared,
  type ProjectEvent,
  type SpanOfDays,
} from '@reflex/counting'
import { FactAt, type EventByDay, type HappenedThere } from '@reflex/ledger'
import { Called, type CalledEvent, type CalledGroup } from '@reflex/messages'
import { Version } from '@reflex/problems'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { HowMuch, type Turn } from './how-much.ts'
import { Times } from './times.ts'
import { say, type Wording } from './wording.ts'

const HOUR = 3_600_000

const SPANS = [
  [1, 'Today'],
  [7, '7 days'],
  [30, '30 days'],
] as const satisfies readonly (readonly [SpanOfDays, string])[]

const WHO = [
  ['person', 'Persons'],
  ['pipeline', 'Pipelines'],
  ['agent', 'Agents'],
] as const

/** A line shows so many days, or as many as there are. */
const LINE = 30

const MOST_COUNTED = 3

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
export type InSpan = HeldAgainst & { readonly span: SpanOfDays; readonly name: string }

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
  /** Which of its names the number counts, or null when that is all of them. */
  readonly counts: Wording | null
  /** Those of which something came, the most frequent first. */
  readonly holds: readonly NamedCount[]
  /** The names of others that came in the 60 days, and not in this span. */
  readonly silent: readonly string[]
  /** What came of each of its events that changed, the worst first. */
  readonly changed: readonly Verdict[]
  readonly days: readonly number[]
}

/** The versions that came out on one day. */
export type Release = {
  readonly daysAgo: number
  /** The name of the version, or how many there were. */
  readonly says: string
}

/** What stands above every page of what happens. */
export type HappenedHead = {
  readonly project: string
  readonly span: SpanOfDays
  readonly says: Wording
  readonly below: Wording
  readonly until: Wording
  readonly times: readonly InSpan[]
}

const ORDER: readonly Verdict[] = ['worse', 'better', 'neither']

const NAME_OF_SPAN: Readonly<Record<SpanOfDays, string>> = {
  1: 'today',
  7: '7 days',
  30: '30 days',
}

const SAYS_SPAN: Readonly<Record<SpanOfDays, readonly [alone: string, beside: string]>> = {
  1: ['Today', 'beside yesterday'],
  7: ['In the last 7 days', 'beside the 7 before'],
  30: ['In the last 30 days', 'beside the 30 before'],
}

/** An event of the last 60 days, and all that is said of it. */
type One = {
  readonly event: ProjectEvent
  readonly at: string
  readonly by: EventByDay['by']
  readonly course: Course
  readonly compared: Compared
  readonly is: CalledEvent
}

type GroupThere = HappenedGroup & { readonly course: Course }

const addressOf = (event: ProjectEvent): string =>
  event.map((word) => encodeURIComponent(String(word))).join('/')

const verdictOf = (more: CalledEvent['more'], { now, was }: Compared): Verdict => {
  if (more === null) return 'neither'
  return now > was === (more === 'good') ? 'better' : 'worse'
}

const byCount = (one: HeldAgainst, other: HeldAgainst): number => other.now - one.now

/** What got worse, then what got better, then the rest, each as they stood. */
const inOrder = (changed: readonly Changed[]): readonly Changed[] =>
  ORDER.flatMap((verdict) => changed.filter((one) => one.verdict === verdict))

/** The names that a number counts, or how many when nobody would read them all. */
const sayCounts = (counts: readonly string[]): Wording =>
  counts.length > MOST_COUNTED
    ? say`It counts ${Count.of(counts.length, 'name')} of these only.`
    : say`It counts ${counts.join(', ')} only.`

const heldAgainst = (course: Course, span: SpanOfDays): HeldAgainst => {
  const { now, was } = Change.of(course, span)
  const [counts, how] = [`${Count.inDigits(now)}, was ${Count.inDigits(was)}`, HowMuch.of(now, was)]
  const turn = HowMuch.turn(now, was)
  return { now, was, says: how === null ? counts : `${counts}, ${how}`, turn }
}

const alone = (course: Course, span: SpanOfDays): HeldAgainst => {
  const now = course.days.slice(-span).reduce((sum, count) => sum + count, 0)
  return { now, was: null, says: Count.inDigits(now), turn: null }
}

/** All that is said of what happens in a project in these days, for whichever page tells it. */
export const Happenings = {
  of: (
    project: string,
    { daily, names, versions, since }: HappenedThere,
    span: SpanOfDays,
    now: number,
  ) => {
    const called = Called.by(names)
    const today = Day.of(new Date(now))
    const began = since ?? today

    /** What was counted from its first day on is held against nothing before both spans were seen whole. */
    const from = began + 2 * span
    const isEarly = (days: SpanOfDays): boolean => began > today - 2 * days
    const counted = (course: Course, days = span): HeldAgainst =>
      isEarly(days) ? alone(course, days) : heldAgainst(course, days)

    const line = Math.min(LINE, today - began + 1)
    const inLine = ({ days }: Course): readonly number[] => days.slice(-line)

    const all: readonly One[] = daily.map(({ event, by }) => {
      const course = Course.sum(Object.values(by))
      const compared = Change.of(course, span)
      return { event, at: addressOf(event), by, course, compared, is: called.event(event) }
    })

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
      Map.groupBy(versions, ({ cameOut }) => today - Day.of(new Date(cameOut))),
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
      const beganDaysAgo = Change.beganDaysAgo(course, span)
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
        releases,
        ask: beganDaysAgo === 0 ? null : askAt(event, beganDaysAgo),
      }
    }
    const furthest = isEarly(span)
      ? []
      : Change.among(all, ({ compared }) => compared).map(changedOf)
    const changed = inOrder(furthest)
    const verdicts = new Map(changed.map(({ at, verdict }) => [at, verdict]))

    const named = (name: string, events: readonly One[]): NamedCount => {
      const [first, ...others] = events
      const at = others.length === 0 && first !== undefined ? first.at : null
      const course = Course.sum(events.map((one) => one.course))
      const verdict = (at !== null && verdicts.get(at)) || null
      return { project, name, at, verdict, days: inLine(course), ...counted(course) }
    }

    const byEvent = new Map(all.map((one) => [one.event, one]))
    const those = (events: readonly ProjectEvent[]): readonly One[] =>
      events.map((event) => byEvent.get(event)).filter((one) => one !== undefined)

    const groupOf = ({ name, means, holds, total, counts }: CalledGroup): GroupThere => {
      const each = holds.map((one) => named(one.name, those(one.events)))
      const events = [...new Set(holds.flatMap((one) => one.events).map(addressOf))]
      const course = Course.sum(those(total).map((one) => one.course))
      return {
        name,
        means,
        course,
        events,
        ...counted(course),
        counts: counts && sayCounts(counts),
        holds: each.filter((one) => one.now > 0).toSorted(byCount),
        silent: each.filter((one) => one.now === 0).map((one) => one.name),
        changed: changed.filter(({ at }) => events.includes(at)).map(({ verdict }) => verdict),
        days: inLine(course),
      }
    }

    const within = (): string => {
      if (began === today) return 'today'
      return today - began + 1 >= span
        ? inThese.replace('In', 'in')
        : `since ${Times.name({ day: began }, now)}`
    }

    const hour = new Date(now - (now % HOUR)).toISOString().slice(11, 16)
    const [inThese, beside] = SAYS_SPAN[span]
    return {
      all,
      changed,
      named,
      counted,
      isEarly: isEarly(span),

      groups: called.groups(all.map(({ event }) => event)).map(groupOf),

      line: inLine,
      askAt,

      /** As in `In the last 7 days, beside the 7 before.` */
      inThese: say`${inThese}, ${beside}.`,

      /** As in `7 days can be compared from 12 January on.` */
      canBeCompared: say`${NAME_OF_SPAN[span]} can be compared from ${Times.name({ day: from }, now)} on.`,

      /** As in `in the last 7 days`, or since when, for a project that is younger. */
      within: within(),

      until: isEarly(1)
        ? say`Days are in UTC.`
        : say`Days are in UTC. Today is counted until ${hour}, and so is the day that it stands beside.`,

      times: (course: Course): readonly InSpan[] =>
        SPANS.map(([days, name]) => ({ span: days, name, ...counted(course, days) })),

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
} as const

export type Happenings = ReturnType<typeof Happenings.of>
