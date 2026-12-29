import { Day, type SpanOfDays } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import {
  Happenings,
  type Changed,
  type Doer,
  type HappenedGroup,
  type HappenedHead,
  type NamedCount,
  type Release,
} from './happenings.ts'
import { Times } from './times.ts'
import { say, type Wording } from './wording.ts'

/** How often one event happened: docs/specs/004-interface-design/pages.md, "The page of one event". */
export type HappenedEventPage = HappenedHead & {
  /** Its address behind that of what happens, which is its words. */
  readonly at: string
  readonly words: readonly string[]
  readonly name: string
  /** What came of it, or null when it stayed within its usual swing. */
  readonly changed: Changed | null
  readonly days: readonly number[]
  /** The most on one whole day, and how many a day on average, or null of less than two whole days. */
  readonly swing: Wording | null
  /** The fact of which somebody can ask why, behind the project. */
  readonly ask: string | null
  readonly who: readonly Doer[]
  /** What comes most in each group that it is in. */
  readonly beside: readonly {
    readonly group: string
    readonly holds: readonly NamedCount[]
    readonly more: Wording | null
  }[]
  readonly releases: readonly Release[]
}

/** So many of a group stand beside one of it. */
const MOST_BESIDE = 7

const besideIn = ({ name, holds }: HappenedGroup): HappenedEventPage['beside'][number] => {
  const others = holds.length - MOST_BESIDE
  return {
    group: name,
    holds: holds.slice(0, MOST_BESIDE),
    more: others > 0 ? say`${Count.of(others, 'other')} came as well.` : null,
  }
}

const GOODNESS = { good: 'More of it is good news.', bad: 'More of it is bad news.' } as const

const averageOf = (whole: readonly number[]): string => {
  const average = whole.reduce((sum, count) => sum + count, 0) / whole.length
  return Count.inDigits(average < 10 ? Math.round(average * 10) / 10 : Math.round(average))
}

const swingOf = (days: readonly number[], now: number): Wording | null => {
  const whole = days.slice(0, -1)
  if (whole.length < 2) return null
  const most = Math.max(...whole)
  const day = Day.of(new Date(now)) - whole.length + whole.lastIndexOf(most)
  return say`At most ${Count.inDigits(most)} on one day, ${Times.name({ day }, now)}, and ${averageOf(whole)} a day on average.`
}

/** How many days ago it came last on a whole one, or null when it did not. */
const lastCame = (days: readonly number[]): number | null => {
  const last = days.slice(0, -1).findLastIndex((count) => count > 0)
  return last < 0 ? null : days.length - 1 - last
}

export const HappenedEventPage = {
  /** Null for what did not happen in the last 60 days. */
  of: (
    project: string,
    there: HappenedThere,
    words: readonly string[],
    span: SpanOfDays,
    now: number,
  ): HappenedEventPage | null => {
    const its = Happenings.of(project, there, span, now)
    const one = its.all.find(({ event }) => event.join('\n') === words.join('\n'))
    if (one === undefined) return null

    const { event, at, course, is } = one
    const changed = its.changed.find((other) => other.at === at) ?? null
    const counts = its.counted(course)
    const days = its.line(course)
    const ago = lastCame(days)
    const said = [is.means, is.more && GOODNESS[is.more]].filter((part) => part !== null)
    return {
      project,
      span,
      at,
      words,
      name: is.name,
      says:
        changed?.says ??
        (its.isEarly
          ? say`${capital(is.name)}: ${Count.of(counts.now, 'time')} ${its.within}.`
          : say`${capital(is.name)}: ${counts.says}.`),
      below: say`${said.length === 0 ? 'Its makers say no more of it.' : said.join(' ')}`,
      until: say`This event alone. ${its.isEarly ? say`${its.canBeCompared} ` : ''}${its.until}`,
      times: its.times(course),
      changed,
      days,
      swing: swingOf(days, now),
      ask: changed?.ask ?? (ago === null ? null : its.askAt(event, ago)),
      who: its.who([one]),
      beside: its.groups.filter(({ events }) => events.includes(at)).map(besideIn),
      releases: its.releases,
    }
  },
} as const
