import type { Vital } from '@reflex/ledger'

/** With fewer whole days than these before it nobody knows what is usual (default). */
const LEAST_DAYS = 4

/** Of fewer than these on a usual day, chance alone explains any day (default). */
const FEWEST = 20

/** So many times fewer than the least of those days, or more than the best of them, is far (default). */
const FAR = 2

const middleOf = (counts: readonly number[]): number =>
  Number(counts.toSorted((one, other) => one - other)[Math.floor(counts.length / 2)])

/** The whole days before the running one. Repositories are told by the month. */
const daysBefore = ({ counts, each }: Vital): readonly number[] =>
  counts === 'repositories' ? [] : each.slice(0, -1).filter((count) => count !== null)

/** What a project brings on a day that is neither the best nor the worst: docs/specs/006-counting/pulse.md. */
export const UsualDay = {
  /** Null with too few whole days to tell. */
  of: (vital: Vital, least = LEAST_DAYS): number | null => {
    const before = daysBefore(vital)
    return before.length < least ? null : middleOf(before)
  },

  /** What a usual day brings where the last 24 hours are far from every day before, or null. */
  farFrom: (vital: Vital): { readonly is: 'fewer' | 'more'; readonly usual: number } | null => {
    const [usual, before] = [UsualDay.of(vital), daysBefore(vital)]
    if (usual === null || vital.lately === null || usual < FEWEST) return null

    const { now } = vital.lately
    if (now * FAR < Math.min(...before)) return { is: 'fewer', usual }
    return now > Math.max(...before) * FAR ? { is: 'more', usual } : null
  },
} as const
