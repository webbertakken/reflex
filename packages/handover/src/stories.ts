import { Count } from './count.ts'
import { capital } from './handover.ts'
import type { Changed, Happenings, OneThere, Verdict } from './happenings.ts'
import type { Stretch } from './stretch.ts'
import { VitalSaid } from './vital-said.ts'
import { say, type Wording } from './wording.ts'

/** How something came to be told: it changed, it went wrong or well, or most of it came in one hour. */
export type Came = 'changed' | 'went wrong' | 'went well' | 'at once'

/** Something of these hours or days that somebody would tell another. */
export type Story = Changed & { readonly came: Came }

/** So often it has to have come before it is told by itself. */
const FEWEST = 10

/** So many of each kind are told. */
const MOST = 3
const MOST_THAT_WENT_WELL = 2

/** An hour that brought hardly more than the others is not the busiest one to anybody. */
const BUSIER = 1.25

/** With fewer hours than these before and after it no hour stands out. */
const FEWEST_HOURS = 6

type Peak = { readonly ago: number; readonly count: number }

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** The column in which most of it came, or null where there are too few to tell one from another. */
const peakOf = (each: readonly number[]): Peak | null => {
  if (each.length < FEWEST_HOURS) return null
  const count = Math.max(...each)
  return { ago: each.length - 1 - each.lastIndexOf(count), count }
}

/** How often it comes in one column when that is no busier than the others. */
const usualOf = (each: readonly number[]): number => sumOf(each) / Math.max(1, each.length)

const storiesOf = (its: Happenings) => {
  const { stretch, versionsAround } = its

  /** As in `71 of them came from 14:00 to 15:00.`, or nothing when no hour or day stands out. */
  const whenOf = (each: readonly number[], many: number): Wording => {
    const peak = peakOf(each)
    if (peak === null || peak.count < FEWEST / 2 || peak.count < 2 * usualOf(each)) return say``
    const when = stretch.isByHour ? stretch.during(peak.ago) : stretch.at(peak.ago)
    const out = versionsAround(peak.ago)
    const part = peak.count === many ? 'All' : Count.inDigits(peak.count)
    return say`${part} of them came ${when}${out === null ? '' : say`, around the time that ${out} came out`}.`
  }

  const storyOf = (
    one: OneThere,
    came: Came,
    verdict: Verdict,
    /** The hour in which it came all at once, or null of what is told of every hour. */
    at: number | null = null,
  ): Story => {
    const { now } = its.counted(one.course)
    const each = stretch.each(one.course)
    return {
      ...its.told(one, at ?? peakOf(each)?.ago ?? 0),
      came,
      verdict,
      beganAgo: at ?? each.length - 1,
      says: say`${capital(one.is.name)}, ${Count.times(now)}.`,
      began: whenOf(each, now),
      since: say`${at === null ? '' : stretch.during(at)}`,
    }
  }

  const most = its.bySelf
    .map((one) => ({ one, now: its.counted(one.course).now }))
    .toSorted((one, other) => other.now - one.now)

  const ofGoodness = (more: 'good' | 'bad') =>
    most
      .filter(
        ({ one, now }) => one.is.more === more && now >= (more === 'bad' ? FEWEST : 2 * FEWEST),
      )
      .map(({ one }) => one)

  /** What came in one hour more often than in all others, and did not at that hour of the day before. */
  const atOnce = (): readonly Story[] => {
    if (!stretch.isByHour) return []
    const stories = most.flatMap(({ one, now }) => {
      const each = stretch.each(one.course)
      const peak = peakOf(each)
      if (peak === null || now < 2 * FEWEST || peak.count <= now / 2 || one.is.more === 'bad')
        return []
      const before = stretch.before(one.course)?.at(-1 - peak.ago) ?? 0
      return before > peak.count / 2 ? [] : [{ ago: peak.ago, one }]
    })
    // What came in the same hour is most often one thing under several names, so it is told once.
    return stories
      .filter(({ ago }, nth) => stories.findIndex((other) => other.ago === ago) === nth)
      .map(({ one, ago }) => storyOf(one, 'at once', 'neither', ago))
  }

  return { storyOf, ofGoodness, atOnce }
}

export const Stories = {
  /** As in `Busiest yesterday from 18:00 to 19:00, with 9.`, or null where no hour or day is known to be. */
  busiest: (stretch: Stretch, each: readonly number[]): Wording | null => {
    const peak = peakOf(each)
    if (peak === null || peak.count < FEWEST / 2 || peak.count < BUSIER * usualOf(each)) return null
    const when = stretch.isByHour ? stretch.during(peak.ago) : stretch.at(peak.ago)
    return say`Busiest ${when}, with ${Count.inDigits(peak.count)}.`
  },

  /**
   * What there is to tell, the worst first. A project too young to say what changed tells what went
   * wrong and well, and any of them at which hour something came all at once.
   */
  of: (its: Happenings): readonly Story[] => {
    if (its.stretch.span === 365) return []

    const { storyOf, ofGoodness, atOnce } = storiesOf(its)
    const changed = its.changed.map((one): Story => ({ ...one, came: 'changed' }))
    const known = new Set(changed.map(({ at }) => at))
    const suddenly = atOnce()
      .filter(({ at }) => !known.has(at))
      .slice(0, MOST)
    if (!its.isEarly) return [...changed, ...suddenly]

    const wrong = ofGoodness('bad')
      .slice(0, MOST)
      .map((one) => storyOf(one, 'went wrong', 'worse'))
    // How much there was of what the project is there for, the page says by itself.
    const ofVital = VitalSaid.groupOf(its)?.events ?? []
    const told = new Set([...ofVital, ...[...wrong, ...suddenly].map(({ at }) => at)])
    const hours = new Set(suddenly.map(({ beganAgo }) => beganAgo))
    const well = ofGoodness('good')
      .filter(({ at, course }) => {
        const peak = peakOf(its.stretch.each(course))
        // One thing under several names comes all at once under each of them.
        const isToldAlready =
          peak !== null && hours.has(peak.ago) && peak.count > its.counted(course).now / 2
        return !told.has(at) && !isToldAlready
      })
      .slice(0, MOST_THAT_WENT_WELL)
      .map((one) => storyOf(one, 'went well', 'better'))
    return [...wrong, ...suddenly, ...well]
  },
} as const
