import { Count } from './count.ts'
import { capital } from './handover.ts'
import type { DaysOfPage, Happenings, SideBySide, Verdict } from './happenings.ts'
import { howItWent } from './how-it-went.ts'
import { HowMuch } from './how-much.ts'
import { say, type Wording } from './wording.ts'

const MOST = 6

/** What changed in a project lately, in short, for its own page. */
export type ShortNews = {
  /** Of how many days it is, which stand beside as many before them. */
  readonly span: DaysOfPage
  /** As in `in the last 17 hours, beside the same hours of the day before`. */
  readonly within: string
  readonly says: Wording
  readonly events: readonly {
    readonly name: string
    /** The address of the event, behind that of the page of what happens, or null of several kinds. */
    readonly at: string | null
    /** What came of it. */
    readonly verdict: Verdict
    readonly means: string | null
    /** Which kinds of it changed, as in `Cpu 138, Test 75`, or null of one event. */
    readonly madeOf: string | null
    /** How often it came in the whole span. */
    readonly now: number
    readonly beside: SideBySide
    /** What it was, as in `was 129`, and `46 since 02:00, was 129` where only that is known of the time before. */
    readonly was: string
    /** As in `6.1 times as often`, or what it was where there are too few for that. */
    readonly how: string
    /** As in `since 2.8.0` and `since 24 November`, or `it began at 06:00` beside counts that have a since. */
    readonly since: Wording
  }[]
}

const wasOf = ({ now, was, since }: SideBySide): string => {
  const before = `was ${Count.inDigits(was)}`
  return since === null ? before : `${Count.inDigits(now)} ${since}, ${before}`
}

/** How much more or less, or both counts of so few that a share says nothing. */
const howOf = ({ now, was }: SideBySide): string =>
  HowMuch.of(now, was) ?? `${Count.inDigits(now)}, was ${Count.inDigits(was)}`

/** Where its counts are since an hour already, a second since beside those would read as another count of it. */
const beganOf = (since: Wording, { since: counted }: SideBySide): Wording =>
  counted === null
    ? since
    : since.map((part, nth) =>
        nth > 0
          ? part
          : {
              ...part,
              text: part.text
                .replace(
                  /^since (?:(yesterday), )?(?=\d)/,
                  (_, day) => `it began ${day ? 'yesterday ' : ''}at `,
                )
                .replace(/^since /, 'it began with '),
            },
      )

/** What is held against one time before says nothing of what is usual. */
const calmIn = (span: DaysOfPage): Wording =>
  say`Nothing got worse or better by more than one ${span === 1 ? 'day' : 'week'} differs from the next, so no version stands out.`

export const ShortNews = {
  /** Null while nothing can be compared. */
  of: ({ changedTogether: changed, isEarly, stretch }: Happenings): ShortNews | null =>
    isEarly
      ? null
      : {
          span: stretch.span,
          within: `${stretch.within}, beside ${stretch.than.replace(/^in /, '')}`,
          says: changed.length === 0 ? calmIn(stretch.span) : howItWent(changed).says,
          events: changed
            .slice(0, MOST)
            .map(({ name, at, verdict, means, madeOf, counts, beside, since }) => ({
              name: capital(name),
              at,
              verdict,
              means,
              madeOf,
              now: counts.now,
              beside,
              was: wasOf(beside),
              how: capital(howOf(beside)),
              since: beganOf(since, beside),
            })),
        },
} as const
