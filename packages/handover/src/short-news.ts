import { ProjectEvent } from '@reflex/counting'
import { capital } from './handover.ts'
import { Happenings, type HeldAgainst, type Verdict } from './happenings.ts'
import { howItWent } from './how-it-went.ts'
import type { Wording } from './wording.ts'

const MOST = 6

/** What happened in a project lately besides visits, in short, for its own page. */
export type ShortNews = {
  /** What changed, or null while nothing can be compared: a sum of all sorts of things says nothing. */
  readonly says: Wording | null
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
  /** Null where nothing happened but visits, which are told as what people came for. */
  of: ({ bySelf, changed, isEarly, named }: Happenings): ShortNews | null => {
    const most = bySelf
      .filter(({ event }) => ProjectEvent.visited(event) === null)
      .map((one) => ({ ...named(one.is.name, [one]), at: one.at }))
      .filter(({ now }) => now > 0)
      .toSorted(Happenings.byCount)
      .map((one) => ({ ...one, counts: one }))
    const events = changed.length > 0 ? changed : most
    if (events.length === 0) return null
    return {
      says: isEarly ? null : howItWent(changed).says,
      events: events
        .slice(0, MOST)
        .map(({ name, at, verdict, counts }) => ({ name: capital(name), at, verdict, counts })),
    }
  },
} as const
