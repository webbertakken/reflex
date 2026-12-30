import { capital } from './handover.ts'
import type { Happenings, HeldAgainst, Verdict } from './happenings.ts'
import { howItWent } from './how-it-went.ts'
import { HowMuch } from './how-much.ts'
import type { Wording } from './wording.ts'

const MOST = 6

/** What changed in a project in the last 7 days, in short, for its own page. */
export type ShortNews = {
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
  of: ({ changed, isEarly }: Happenings): ShortNews | null =>
    isEarly
      ? null
      : {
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
