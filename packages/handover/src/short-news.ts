import { capital } from './handover.ts'
import type { DaysOfPage, Happenings, HeldAgainst, Verdict } from './happenings.ts'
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
    readonly counts: HeldAgainst
    /** As in `6.1 times as often`, or what it was where there are too few for that. */
    readonly how: string
    /** As in `since 2.8.0` and `since 24 November`. */
    readonly since: Wording
  }[]
}

/** How much more or less, or both counts of so few that a share says nothing. */
const howOf = ({ now, was, says }: HeldAgainst): string =>
  String([HowMuch.of(now, Number(was)), says].find((one) => one !== null))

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
            .map(({ name, at, verdict, means, madeOf, counts, since }) => ({
              name: capital(name),
              at,
              verdict,
              means,
              madeOf,
              counts,
              how: capital(howOf(counts)),
              since,
            })),
        },
} as const
