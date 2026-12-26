import { SharedNumber } from './shared-number.ts'

const FEWEST_PLACES = 8

/** The share of the places in use, at most, in a tally that suits its crowd. */
const FULLEST = 0.5

/** Which numbers were seen in one month, told by how many places there are and how many are in use. */
export type Tally = { readonly places: number; readonly used: number }

/** Two months side by side: the places in use in the one before, in the one after, and in either. */
export type TwoMonths = {
  readonly places: number
  readonly before: number
  readonly after: number
  readonly either: number
}

export type Moves = { readonly onboarded: number; readonly offboarded: number }

/** Linear counting: the fuller the tally, the more projects share a place with another. */
const projects = ({ places, used }: Tally): number | null =>
  used < places ? -places * Math.log(1 - used / places) : null

export const Tally = {
  /** How many projects there were, or null when the tally is full and cannot tell. */
  projects,

  /** How many projects came and how many went, or null when the tallies are too full to tell. */
  moves: ({ places, before, after, either }: TwoMonths): Moves | null => {
    const all = projects({ places, used: either })
    const old = projects({ places, used: before })
    const current = projects({ places, used: after })
    if (all === null || old === null || current === null) return null

    return { onboarded: all - old, offboarded: all - current }
  },

  /** The fewest places that at most half fill with this many projects: fewer hide them better. */
  placesFor: (expected: number): number => {
    const room = expected / -Math.log(1 - FULLEST)
    const places = 2 ** Math.ceil(Math.log2(Math.max(room, FEWEST_PLACES)))

    return Math.min(places, SharedNumber.last)
  },
} as const
