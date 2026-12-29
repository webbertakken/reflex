import {
  Change,
  Course,
  Day,
  type Compared,
  type ProjectEvent,
  type SpanOfDays,
} from '@reflex/counting'
import type { EventByDay } from '@reflex/ledger'
import { Called, type EventNames } from '@reflex/messages'
import { Version } from '@reflex/problems'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { HowMuch } from './how-much.ts'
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

/** What happened in a project: every event of the last 60 days, what they are called, and what came out. */
export type HappenedThere = {
  readonly daily: readonly EventByDay[]
  readonly names: EventNames
  /** Every version of those days, the first one first. */
  readonly versions: readonly Version[]
}

/** What more or less of something is, by what its makers say. */
export type Verdict = 'worse' | 'better' | 'neither'

/** How often something came in the span and in the one before it. */
export type HeldAgainst = {
  readonly now: number
  /** Null while nothing was counted yet at that time. */
  readonly was: number | null
  /** As in `150, was 33, 4.5 times as often`. */
  readonly says: string
}

/** What came under one name. */
export type NamedCount = HeldAgainst & {
  readonly name: string
  /** The address of an event behind that of the page, or null of several together. */
  readonly at: string | null
  /** What came of it, when it changed. */
  readonly verdict: Verdict | null
}

export type Changed = {
  readonly verdict: Verdict
  readonly at: string
  readonly name: string
  /** As in `The receiver was asleep, 4.5 times as often.` */
  readonly says: Wording
  readonly means: string | null
  readonly counts: HeldAgainst
  readonly began: Wording
  /** The last 30 days, of which the running one is the last, and when it began among those. */
  readonly days: readonly number[]
  readonly beganDaysAgo: number
}

export type HappenedGroup = HeldAgainst & {
  readonly name: string
  readonly means: string | null
  /** Which of its names the number counts, or null when that is all of them. */
  readonly counts: Wording | null
  /** Those of which something came, the most frequent first. */
  readonly holds: readonly NamedCount[]
  /** How many others came in the 60 days, and not in this span. */
  readonly silent: number
}

export type HappenedPage = {
  readonly project: string
  readonly span: SpanOfDays
  readonly says: Wording
  readonly below: Wording
  readonly until: Wording
  readonly times: readonly (HeldAgainst & {
    readonly span: SpanOfDays
    readonly name: string
  })[]
  readonly changed: readonly Changed[]
  /** What only began, or null when nothing did. */
  readonly fresh: { readonly says: Wording; readonly events: readonly NamedCount[] } | null
  readonly groups: readonly HappenedGroup[]
  readonly who: readonly (HeldAgainst & { readonly name: string })[]
}

const ORDER: readonly Verdict[] = ['worse', 'better', 'neither']

const LINE = 30

const heldAgainst = (course: Course, span: SpanOfDays, isTooEarly = false): HeldAgainst => {
  const { now, was } = Change.of(course, span)
  if (isTooEarly) return { now, was: null, says: Count.inDigits(now) }

  const [counts, how] = [`${Count.inDigits(now)}, was ${Count.inDigits(was)}`, HowMuch.of(now, was)]
  return { now, was, says: how === null ? counts : `${counts}, ${how}` }
}

const addressOf = (event: ProjectEvent): string =>
  event.map((word) => encodeURIComponent(String(word))).join('/')

const verdictOf = (more: 'good' | 'bad' | null, { now, was }: Compared): Verdict => {
  if (more === null) return 'neither'
  return now > was === (more === 'good') ? 'better' : 'worse'
}

const byCount = (one: HeldAgainst, other: HeldAgainst): number => other.now - one.now

const things = (count: number): string => Count.ofInWords(count, 'thing')

const headline = (changed: readonly Changed[]): { says: Wording; more: string } => {
  const [worse = 0, better = 0, neither = 0] = ORDER.map(
    (verdict) => changed.filter((one) => one.verdict === verdict).length,
  )
  const alone = worse === 0 && better === 0
  if (alone && neither === 0) return { says: say`Nothing changed more than usual.`, more: '' }
  if (alone) {
    return { says: say`${capital(things(neither))} changed more than usual.`, more: '' }
  }
  const more =
    neither === 0
      ? ''
      : ` ${capital(Count.ofInWords(neither, 'other'))} changed, neither good nor bad.`
  if (worse === 0)
    return { says: say`${capital(things(better))} got better, and nothing got worse.`, more }
  if (better === 0)
    return { says: say`${capital(things(worse))} got worse, and nothing got better.`, more }
  return {
    says: say`${capital(things(worse))} got worse, and ${Count.inWords(better)} got better.`,
    more,
  }
}

const SPAN_SAYS: Readonly<Record<SpanOfDays, string>> = {
  1: 'Today, beside yesterday.',
  7: 'In the last 7 days, beside the 7 before.',
  30: 'In the last 30 days, beside the 30 before.',
}

/** What happens in a project: docs/specs/004-interface-design/pages.md, "The page of what happens". */
export const HappenedPage = {
  of: (
    project: string,
    { daily, names, versions }: HappenedThere,
    span: SpanOfDays,
    now: number,
  ): HappenedPage => {
    const called = Called.by(names)
    const today = Day.of(new Date(now))
    const all = daily.map(({ event, by }) => {
      const course = Course.sum(Object.values(by))
      return { event, course, compared: Change.of(course, span), is: called.event(event) }
    })
    type One = (typeof all)[number]
    const total = Course.sum(all.map(({ course }) => course))
    const isTooEarly = Change.of(total, span).isNew

    const inSpan = (courses: readonly Course[]): HeldAgainst =>
      heldAgainst(Course.sum(courses), span, isTooEarly)

    const beganOn = (daysAgo: number): Wording => {
      const day = today - daysAgo
      const when = daysAgo === 0 ? 'today' : `on ${Times.name({ day }, now)}`
      const out = Version.outBy(Day.begins(day), versions)
      const [only] = out
      if (only === undefined) return say`It began ${when}. No version came out then.`
      return out.length === 1
        ? say`It began ${when}, when ${{ is: 'version', text: only.name }} came out.`
        : say`It began ${when}, when ${Count.of(out.length, 'version')} came out.`
    }

    const changedOf = ({ event, course, compared, is }: One): Changed => {
      const counts = heldAgainst(course, span)
      const how = HowMuch.of(compared.now, compared.was)
      const beganDaysAgo = Change.beganDaysAgo(course, span)
      return {
        verdict: verdictOf(is.more, compared),
        at: addressOf(event),
        name: is.name,
        says: say`${capital(is.name)}${how === null ? `: ${counts.says}` : `, ${how}`}.`,
        means: is.means,
        counts,
        began: beganOn(beganDaysAgo),
        days: course.days.slice(-LINE),
        beganDaysAgo,
      }
    }
    const furthest = Change.among(all, ({ compared }) => compared).map(changedOf)
    const changed = ORDER.flatMap((verdict) => furthest.filter((one) => one.verdict === verdict))
    const verdicts = new Map(changed.map(({ at, verdict }) => [at, verdict]))

    const named = (name: string, events: readonly One[]): NamedCount => {
      const [first, ...others] = events.map(({ event }) => addressOf(event))
      const at = others.length === 0 && first !== undefined ? first : null
      return {
        name,
        at,
        verdict: (at !== null && verdicts.get(at)) || null,
        ...inSpan(events.map(({ course }) => course)),
      }
    }

    const byEvent = new Map(all.map((one) => [one.event, one]))
    const those = (events: readonly ProjectEvent[]): readonly One[] =>
      events.map((event) => byEvent.get(event)).filter((one) => one !== undefined)
    const groups = called
      .groups(all.map(({ event }) => event))
      .map(({ name, means, holds, total: counted, counts }): HappenedGroup => {
        const each = holds.map((one) => named(one.name, those(one.events)))
        const came = each.filter((one) => one.now > 0)
        return {
          name: capital(name),
          means,
          ...inSpan(those(counted).map(({ course }) => course)),
          counts: counts && say`It counts ${counts.join(', ')} only.`,
          holds: came.toSorted(byCount),
          silent: each.length - came.length,
        }
      })

    const isFresh = all.filter(({ compared }) => compared.isNew && compared.now > 0)
    const begins = span === 30 ? span : 2 * span
    const fresh =
      isTooEarly || isFresh.length === 0
        ? null
        : {
            says: say`${Count.of(isFresh.length, 'event')} only began in these ${String(begins)} days.`,
            events: isFresh.map((one) => named(one.is.name, [one])).toSorted(byCount),
          }

    const { says, more } = headline(changed)
    const first = total.days.findIndex((count) => count > 0)
    const firstDay = Times.name({ day: today - Course.days + 1 + first }, now)
    const hour = new Date(now - (now % HOUR)).toISOString().slice(11, 16)
    return {
      project,
      span,
      says:
        first < 0
          ? say`Nothing happened yet.`
          : isTooEarly
            ? say`It is too early to say what changed.`
            : says,
      below:
        first < 0
          ? say`No event came in the last 60 days.`
          : isTooEarly
            ? say`That takes more than ${String(begins)} days, and the first event came on ${firstDay}.`
            : say`${SPAN_SAYS[span]}${more}`,
      until: say`Days are in UTC. Today is counted until ${hour}, and so is the day that it stands beside.`,
      times: SPANS.map(([days, name]) => ({
        span: days,
        name,
        ...heldAgainst(total, days, Change.of(total, days).isNew),
      })),
      changed,
      fresh,
      groups,
      who: WHO.map(([doer, name]) => ({
        name,
        ...inSpan(daily.map(({ by }) => by[doer])),
      })),
    }
  },
} as const
