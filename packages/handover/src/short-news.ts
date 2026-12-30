import { capital } from './handover.ts'
import type { DaysOfPage, Happenings, HeldAgainst, Verdict } from './happenings.ts'
import { howItWent } from './how-it-went.ts'
import { HowMuch } from './how-much.ts'
import type { Wording } from './wording.ts'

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
    /** The address of the event, behind that of the page of what happens. */
    readonly at: string
    /** What came of it. */
    readonly verdict: Verdict
    readonly means: string | null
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

export const ShortNews = {
  /** Null while nothing can be compared. */
  of: ({ changed, isEarly, stretch }: Happenings): ShortNews | null =>
    isEarly
      ? null
      : {
          span: stretch.span,
          within: `${stretch.within}, beside ${stretch.than.replace(/^in /, '')}`,
          says: howItWent(changed).says,
          events: changed.slice(0, MOST).map(({ name, at, verdict, means, counts, since }) => ({
            name: capital(name),
            at,
            verdict,
            means,
            counts,
            how: capital(howOf(counts)),
            since,
          })),
        },
} as const
