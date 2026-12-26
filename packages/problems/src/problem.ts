import type { KnownSentence } from './known-sentence.ts'
import { Proof, type Counted } from './proof.ts'
import { Version } from './version.ts'

/** How a problem fared in one version, counted from its first error on. */
export type InVersion = Counted & { readonly version: Version }

/** What was decided or said about a problem last. The counts tell the rest. */
export type Handling =
  | 'new'
  | 'only counted'
  | 'waiting'
  | 'in hand'
  | { readonly repairedIn: Version }

export type Standing =
  | { readonly state: 'new' | 'only counted' | 'waiting' | 'in hand' | 'repaired' }
  | {
      readonly state: 'being proven'
      readonly expected: number
      /** How many thirds of the runs that it takes are there. */
      readonly thirds: number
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

export const Problem = {
  /** Whether an error makes a problem, by its known sentence, or null for an unknown error. */
  isMadeBy: (sentence: KnownSentence | null): boolean => sentence?.owner !== 'user',

  /** Where a problem stands. An agent only says that it is repaired; what was counted decides. */
  standing: (handling: Handling, counts: readonly InVersion[]): Standing => {
    if (typeof handling === 'string') return { state: handling }

    const isIn = ({ version }: InVersion) => Version.holds(version, handling.repairedIn)
    const since = total(counts.filter(isIn))
    if (since.runs === 0 && since.errors === 0) return { state: 'repaired' }

    const before = total(counts.filter((count) => !isIn(count)))
    const expected = Proof.expected(before, since.runs)
    if (since.errors > 0) return { state: 'back', expected, came: since.errors }

    const share = since.runs / Proof.runsNeeded(before)
    return share >= 1
      ? { state: 'proven', expected }
      : { state: 'being proven', expected, thirds: Math.floor(3 * share) }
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
