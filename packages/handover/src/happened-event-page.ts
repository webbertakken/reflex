import { Day } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import {
  addressOf,
  Happenings,
  type Changed,
  type DaysOfPage,
  type Doer,
  type HappenedGroup,
  type HappenedHead,
  type NamedCount,
  type Release,
} from './happenings.ts'
import { NamesShown } from './names-shown.ts'
import type { Stretch } from './stretch.ts'
import { Times } from './times.ts'
import { say, type Wording } from './wording.ts'

/** How often one event happened: docs/specs/004-interface-design/pages.md, "The page of one event". */
export type HappenedEventPage = HappenedHead & {
  /** Its address behind that of what happens, which is its words. */
  readonly at: string
  readonly words: readonly string[]
  readonly name: string
  /** The timing of which it is one range, or null. */
  readonly timing: string | null
  /** What came of it, or null when it stayed within its usual swing. */
  readonly changed: Changed | null
  readonly each: readonly number[]
  /** The same hours of the day before, or null where nothing stands beside each. */
  readonly before: readonly number[] | null
  /** The most on one whole day, and how many a day on average, or null of less than two whole days. */
  readonly swing: Wording | null
  /** The fact of which somebody can ask why, behind the project. */
  readonly ask: string | null
  readonly who: readonly Doer[]
  /** What stands in each group that it is in. */
  readonly beside: readonly {
    readonly group: string
    readonly holds: readonly NamedCount[]
    readonly more: Wording | null
  }[]
  readonly releases: readonly Release[]
}

/** So many of a large group stand beside one of it. */
const MOST_BESIDE = 7

const besideIn = (group: HappenedGroup): HappenedEventPage['beside'][number] => {
  const holds = NamesShown.of(group, MOST_BESIDE)
  const others = group.holds.length - holds.length
  return {
    group: group.name,
    holds,
    more: others > 0 ? say`${Count.of(others, 'other')} came as well.` : null,
  }
}

const GOODNESS = { good: 'More of it is good news.', bad: 'More of it is bad news.' } as const

const averageOf = (whole: readonly number[]): string => {
  const average = whole.reduce((sum, count) => sum + count, 0) / whole.length
  return Count.inDigits(average < 10 ? Math.round(average * 10) / 10 : Math.round(average))
}

const swingOf = (
  line: readonly number[],
  { isByHour, span, during }: Stretch,
  now: number,
): Wording | null => {
  const whole = line.slice(0, -1)
  if (whole.length < 2) return null
  const most = Math.max(...whole)
  const ago = whole.length - whole.lastIndexOf(most)
  const today = Day.of(new Date(now))
  const when = (day: Day): string => Times.name({ day }, now)
  if (isByHour)
    return say`At most ${Count.inDigits(most)} in one hour, ${during(ago)}, and ${averageOf(whole)} an hour on average.`
  return span === 365
    ? say`At most ${Count.inDigits(most)} in one week, from ${when(today - 7 * ago - 6)} on, and ${averageOf(whole)} a week on average.`
    : say`At most ${Count.inDigits(most)} on one day, ${when(today - ago)}, and ${averageOf(whole)} a day on average.`
}

/** How many days ago it came last on a whole one, or null when it did not. */
const lastCame = (days: readonly number[]): number | null => {
  const last = days.slice(0, -1).findLastIndex((count) => count > 0)
  return last < 0 ? null : days.length - 1 - last
}

export const HappenedEventPage = {
  /** Null for what did not happen in the last year. */
  of: (
    project: string,
    there: HappenedThere,
    words: readonly string[],
    span: DaysOfPage,
    clock: Clock,
  ): HappenedEventPage | null => {
    const its = Happenings.of(project, there, span, clock)
    const one = its.all.find(({ event }) => event.join('\n') === words.join('\n'))
    if (one === undefined) return null

    const { event, at, course, is } = one
    const changed = its.changed.find((other) => other.at === at) ?? null
    const counts = its.counted(course)
    const ago = lastCame(course.days)
    const each = its.stretch.each(course)
    const said = [is.means, is.more && GOODNESS[is.more]].filter((part) => part !== null)
    return {
      project,
      span,
      ends: its.stretch.ends,
      at,
      words,
      name: is.name,
      timing:
        there.names.timings?.find(({ ranges }) =>
          ranges.some(({ events }) => events.some((other) => addressOf(other) === at)),
        )?.name ?? null,
      says:
        changed?.says ??
        (its.isEarly
          ? say`${capital(is.name)}: ${Count.of(counts.now, 'time')} ${its.within}.`
          : say`${capital(is.name)}: ${counts.says}.`),
      below: say`${said.length === 0 ? 'Its makers say no more of it.' : said.join(' ')}`,
      until: say`This event alone. ${its.isEarly ? say`${its.canBeCompared} ` : ''}${its.until}`,
      times: its.times(course),
      changed,
      each,
      before: its.stretch.before(course),
      swing: swingOf(each, its.stretch, clock.now),
      ask: changed?.ask ?? (ago === null ? null : its.askAt(event, ago)),
      who: its.who([one]),
      beside: its.groups.filter(({ events }) => events.includes(at)).map(besideIn),
      releases: its.releases,
    }
  },
} as const
