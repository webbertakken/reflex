import { Count } from './count.ts'
import { capital } from './handover.ts'
import type { Changed, Happenings, Verdict } from './happenings.ts'
import { kindsTogether, type Together } from './kinds-together.ts'
import { MadeOf } from './made-of.ts'
import type { Stretch } from './stretch.ts'
import { VitalSaid } from './vital-said.ts'
import { say, type Wording } from './wording.ts'

/** How something came to be told. What only came often says nothing of good or bad, so it is not. */
export type Came = 'changed' | 'went wrong' | 'went well'

/** Something of these hours or days that somebody would tell another. */
export type Story = Changed & {
  readonly came: Came
  /** The addresses of all that it is made of. */
  readonly events: readonly string[]
}

/** So often it has to have come before it is told by itself. */
const FEWEST = 10

/** So many of each kind are told. */
const MOST = 5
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

/** What went wrong or well, for as long as nobody can say what changed. */
const storiesOf = (its: Happenings) => {
  const { stretch } = its

  /** As in `71 of them came from 14:00 to 15:00.`, or nothing when no hour or day stands out. */
  const whenOf = (each: readonly number[], many: number): Wording => {
    const peak = peakOf(each)
    if (peak === null || peak.count < FEWEST / 2 || peak.count < 2 * usualOf(each)) return say``
    const when = stretch.isByHour ? stretch.during(peak.ago) : stretch.at(peak.ago)
    const out = its.versionsAround(peak.ago)
    const part = peak.count === many ? 'All' : Count.inDigits(peak.count)
    return say`${part} of them came ${when}${out === null ? '' : say`, around the time that ${out} came out`}.`
  }

  const storyOf = (one: Together, came: Came, verdict: Verdict): Story => {
    const { first } = one
    const { now } = its.counted(one.course)
    const each = stretch.each(one.course)
    const kinds = MadeOf.of(
      one.name,
      one.kinds.map(({ event, is, course }) => ({
        event,
        name: is.name,
        count: its.counted(course).now,
      })),
    )
    const group = its.groups.find(({ events }) => events.includes(first.at))
    const isTogether = one.kinds.length > 1
    const madeOf = isTogether && kinds !== null ? `${MadeOf.says(kinds)}.` : ''
    const when = whenOf(each, now)
    // Today has no fact yet that somebody could ask of, and yesterday has.
    const cameYesterday = Number(first.course.days.at(-2)) > 0
    const told = its.told(first, peakOf(each)?.ago ?? 0)
    return {
      ...told,
      at: isTogether ? encodeURIComponent(String(group?.name)) : first.at,
      events: one.kinds.map(({ at }) => at),
      name: one.name,
      means: one.means,
      counts: its.counted(one.course),
      each,
      before: null,
      ask: told.ask ?? (cameYesterday ? its.askAt(first.event, 1) : null),
      came,
      verdict,
      beganAgo: each.length - 1,
      says: say`${capital(one.name)}, ${Count.times(now)}.`,
      began: say`${when}${when.length > 0 && madeOf !== '' ? ' ' : ''}${madeOf}`,
      since: say``,
    }
  }

  return (more: 'good' | 'bad', fewest: number): readonly Story[] =>
    kindsTogether(
      its,
      its.bySelf.filter(({ is }) => is.more === more),
    )
      .map((one) => ({ one, now: its.counted(one.course).now }))
      .filter(({ now }) => now >= fewest)
      // What was only late got done after all, so it comes after what never was.
      .toSorted(
        (one, other) => Number(one.one.isLate) - Number(other.one.isLate) || other.now - one.now,
      )
      .map(({ one }) => {
        const [came, verdict] =
          more === 'bad' ? (['went wrong', 'worse'] as const) : (['went well', 'better'] as const)
        return storyOf(one, came, verdict)
      })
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
   * wrong and well.
   */
  of: (its: Happenings): readonly Story[] => {
    if (its.stretch.span === 365) return []
    if (!its.isEarly)
      return its.changed.map((one): Story => ({ ...one, came: 'changed', events: [one.at] }))

    const tell = storiesOf(its)
    const wrong = tell('bad', FEWEST).slice(0, MOST)
    // How much there was of what the project is there for, the page says by itself.
    const ofVital = new Set(VitalSaid.eventsOf(its))
    const well = tell('good', 2 * FEWEST)
      .filter(({ events }) => !events.some((one) => ofVital.has(one)))
      .slice(0, MOST_THAT_WENT_WELL)
    return [...wrong, ...well]
  },
} as const
