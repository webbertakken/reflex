import type { HappenedThere } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { capital } from './handover.ts'
import { HappenedPage } from './happened-page.ts'
import type { HeldAgainst, Verdict } from './happenings.ts'
import { Stretch } from './stretch.ts'
import type { Wording } from './wording.ts'

const MOST = 6

/** What happened in a project lately, in short, for its own page. */
export type ShortNews = {
  readonly says: Wording
  readonly below: Wording
  readonly events: readonly {
    readonly name: string
    /** The address of the event, behind that of the page of what happens. */
    readonly at: string
    /** What came of it, or null of something that did not change. */
    readonly verdict: Verdict | null
    readonly counts: HeldAgainst
  }[]
}

export const ShortNews = {
  /** Null of a project in which nothing happened. */
  of: (project: string, there: HappenedThere, clock: Clock): ShortNews | null => {
    if (there.daily.length === 0) return null

    const { says, below, changed, most } = HappenedPage.of(
      project,
      there,
      Stretch.atFirst(there.began, clock),
      clock,
    )
    const events: ShortNews['events'] =
      changed.length > 0 ? changed : most.map((one) => ({ ...one, counts: one }))
    return {
      says,
      below,
      events: events
        .slice(0, MOST)
        .map(({ name, at, verdict, counts }) => ({ name: capital(name), at, verdict, counts })),
    }
  },
} as const
