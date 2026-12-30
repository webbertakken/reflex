import { capital } from './handover.ts'
import type { Happenings, HeldAgainst, Verdict } from './happenings.ts'
import { howItWent } from './how-it-went.ts'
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
    readonly counts: HeldAgainst
  }[]
}

export const ShortNews = {
  /** Null while nothing can be compared. */
  of: ({ changed, isEarly }: Happenings): ShortNews | null =>
    isEarly
      ? null
      : {
          says: howItWent(changed).says,
          events: changed
            .slice(0, MOST)
            .map(({ name, at, verdict, counts }) => ({ name: capital(name), at, verdict, counts })),
        },
} as const
