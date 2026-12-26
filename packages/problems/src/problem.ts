import type { KnownSentence } from './known-sentence.ts'
import { Proof, type Counted } from './proof.ts'
import { Version } from './version.ts'

/** How a problem fared in one version, counted from its first error on. */
export type InVersion = Counted & { readonly version: Version }

/** What was decided or said about a problem last. The counts tell the rest. */
export type Handling = 'new' | 'only counted' | 'waiting' | 'in hand' | Repaired

type Repaired = {
  readonly repairedIn: Version
  /** What was to be expected by the time that the repair was found proven, or null before that. */
  readonly foundProven: { readonly expected: number } | null
}

export type Standing =
  | { readonly state: 'new' | 'only counted' | 'waiting' | 'in hand' | 'repaired' }
  | {
      readonly state: 'being proven'
      readonly expected: number
      /** How many thirds of the runs that it takes are there. */
      readonly thirds: number
      readonly runs: number
      readonly needed: number
      /** When the first version came out that ran with the repair. */
      readonly since: number
    }
  | { readonly state: 'proven'; readonly expected: number }
  | { readonly state: 'back'; readonly expected: number; readonly came: number }

const total = (counts: readonly InVersion[]): Counted =>
  counts.reduce(
    (sum, { errors, runs }) => ({ errors: sum.errors + errors, runs: sum.runs + runs }),
    {
      errors: 0,
      runs: 0,
    },
  )

const isIn =
  (repairedIn: Version) =>
  ({ version }: InVersion): boolean =>
    Version.holds(version, repairedIn)

/** What was counted in the versions that do not have a repair. */
const without = (repairedIn: Version, counts: readonly InVersion[]): Counted => {
  const has = isIn(repairedIn)
  return total(counts.filter((count) => !has(count)))
}

export const Problem = {
  without,

  /** Whether an error makes a problem, by its known sentence, or null for an unknown error. */
  isMadeBy: (sentence: KnownSentence | null): boolean => sentence?.owner !== 'user',

  /** Where a problem stands. An agent only says that it is repaired; what was counted decides. */
  standing: (handling: Handling, counts: readonly InVersion[]): Standing => {
    if (typeof handling === 'string') return { state: handling }

    const { repairedIn, foundProven } = handling
    const has = isIn(repairedIn)
    const having = counts.filter((count) => has(count) && (count.runs > 0 || count.errors > 0))
    const { errors, runs } = total(having)
    const before = without(repairedIn, counts)
    const expected = Proof.expected(before, runs)
    if (errors > 0) return { state: 'back', expected, came: errors }

    // Older versions run on, so what was proven could look unproven again. It is not.
    const needed = Proof.runsNeeded(before)
    if (foundProven !== null || runs >= needed) {
      return { state: 'proven', expected: Math.max(expected, foundProven?.expected ?? 0) }
    }
    if (having.length === 0) return { state: 'repaired' }

    const thirds = Math.floor((3 * runs) / needed)
    const since = Math.min(...having.map(({ version }) => version.cameOut))
    return { state: 'being proven', expected, thirds, runs, needed, since }
  },

  /** How each state is known, which a page shows before it says what the state is. */
  known: {
    new: 'counted',
    'only counted': 'decided',
    waiting: 'decided',
    'in hand': 'said',
    repaired: 'said',
    'being proven': 'expected',
    proven: 'counted',
    back: 'counted',
  } as const satisfies Record<Standing['state'], 'counted' | 'decided' | 'said' | 'expected'>,

  /** From the first error of a problem until the version came out that was proven. */
  reactionTime: (firstError: number, proven: Version): number => proven.cameOut - firstError,
} as const
