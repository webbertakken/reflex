import { Day, ProjectEvent } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { Answered } from './answered.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { addressOf } from './event-address.ts'
import { capital } from './handover.ts'
import {
  Happenings,
  type DaysOfPage,
  type Doer,
  type HappenedGroup,
  type HappenedHead,
  type OneThere,
  type NamedCount,
  type Release,
} from './happenings.ts'
import { NamesShown } from './names-shown.ts'
import { SaidOften } from './said-often.ts'
import { Share } from './share.ts'
import { Stories, type Story } from './stories.ts'
import type { Stretch } from './stretch.ts'
import { Times } from './times.ts'
import { say, type Wording } from './wording.ts'

/** How often one event happened: docs/specs/004-interface-design/pages.md, "The page of one event". */
export type HappenedEventPage = HappenedHead & {
  readonly answer: Answered
  /** What became of it and what it means, for whoever sees by its mark whether it is good. */
  readonly about: string
  /** All of its kinds that came, the most first, or null of a single event. */
  readonly kinds: readonly NamedCount[] | null
  /** Its address behind that of what happens, which is its words. */
  readonly at: string
  readonly words: readonly string[]
  readonly name: string
  /** The timing of which it is one range, or null. */
  readonly timing: string | null
  /** What the news tells of it: that it changed, went wrong or well, or came all at once. Null of what is as ever. */
  readonly story: Story | null
  /** How much of each group it is, as in `98 % of Turn failures`, where that says something. */
  readonly shares: readonly { readonly group: string; readonly says: string }[]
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

/** Of fewer than these in a group a share is no fact. */
const ENOUGH = 20

const shareOf = ({ name, total, now, steps }: HappenedGroup, at: string, its: number) => {
  const isPart = steps === null && total.includes(at) && its < now && now >= ENOUGH
  return isPart ? [{ group: name, says: Share.says(its / now) }] : []
}

const ofWhat = ({ isWhole }: OneThere): string =>
  isWhole ? 'All of its kinds together' : 'This event alone'

/** What became of it and what it means, or the path of a page that nobody has words for. */
const saidOf = ({ event, is }: OneThere, became: string | null, isWrong: boolean) => {
  const about = [became, is.means].filter((part) => part !== null)
  const all = [...about, ...(is.more ? [GOODNESS[is.more]] : [])]
  const path = ProjectEvent.visited(event) === null ? undefined : event[2]
  const ofPath = path === undefined ? '' : `People opened ${path}.`
  return {
    below: say`${all.join(' ') || ofPath}`,
    about: (isWrong ? about : all).join(' ') || ofPath,
  }
}

const timingOf = ({ names }: HappenedThere, at: string): string | null =>
  names.timings?.find(({ ranges }) =>
    ranges.some(({ events }) => events.some((one) => addressOf(one) === at)),
  )?.name ?? null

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
    const one = its.eventNamed(words)
    if (one === undefined) return null

    const { at, course, is } = one
    const story = Stories.of(its).find(({ events }) => events.includes(at)) ?? null
    const counts = its.counted(course)
    const each = its.stretch.each(course)
    const became = story?.became ?? its.becameOf(is.name, counts.now)
    return {
      project,
      span,
      ends: its.stretch.ends,
      at,
      words,
      name: is.name,
      timing: timingOf(there, at),
      says:
        story?.came === 'changed'
          ? story.says
          : SaidOften.times(capital(is.name), counts, its.stretch),
      ...saidOf(one, became, story?.isWrong === true),
      until: say`${ofWhat(one)}. ${its.isEarly ? say`${its.canBeCompared} ` : ''}${its.until}`,
      times: its.times(course),
      story,
      shares: its.groups().flatMap((group) => shareOf(group, at, counts.now)),
      each,
      before: its.stretch.before(course),
      // In which hour most of it came is told already.
      swing:
        story !== null && story.came !== 'changed' && story.when.length > 0
          ? null
          : swingOf(each, its.stretch, clock.now),
      ask: story?.ask ?? its.askOfLast(one),
      answer: Answered.of(capital(is.name), counts, its.stretch, {
        number: Count.inDigits(counts.now),
        noun: counts.now === 1 ? 'time' : 'times',
      }),
      kinds: one.isWhole ? its.kindsOf(at) : null,
      who: its.who(one),
      beside: its
        .groups()
        .filter(({ events }) => events.includes(at))
        .map(besideIn),
      releases: its.releases,
    }
  },
} as const
