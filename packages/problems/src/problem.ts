import type { KnownSentence } from './known-sentence.ts'
import { Proof, type Counted, type Ran } from './proof.ts'
import { Version } from './version.ts'

/** How a problem fared in one version, counted from its first error on. */
export type InVersion = {
  readonly version: Version
  readonly errors: number
  readonly runs: number
  /** From when until when it told something. It is told of a server alone. */
  readonly told?: { readonly from: number; readonly to: number }
}

/** What was decided or said about a problem last. The counts tell the rest. */
export type Handling = 'new' | 'only counted' | 'closed' | 'waiting' | 'in hand' | Repaired

type Repaired = {
  readonly repairedIn: Version
  /** What was to be expected by the time that the repair was found proven, or null before that. */
  readonly foundProven: { readonly expected: number } | null
}

export type Standing =
  | { readonly state: 'new' | 'only counted' | 'closed' | 'waiting' | 'in hand' | 'repaired' }
  | {
      readonly state: 'being proven'
      readonly expected: number
      /** How many thirds of the runs that it takes are there. */
      readonly thirds: number
      readonly runs: number
      readonly needed: number
      /** When the first version came out that ran with the repair. */
      readonly since: number
      /** For how long it has to run without the error as well, on a server. */
      readonly lasts?: number
      /** Whether too few errors came before it to say when it is proven. */
      readonly isUnforeseen?: true
    }
  | { readonly state: 'proven'; readonly expected: number }
  | { readonly state: 'back'; readonly expected: number; readonly came: number }

const total = (counts: readonly InVersion[]): { errors: number; runs: number } =>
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

/** For how long these versions told something, and up to this moment at least, where that is known. */
const lasted = (counts: readonly InVersion[], until = 0): Pick<Ran, 'during'> => {
  const told = counts.flatMap((count) => count.told ?? [])
  const during =
    Math.max(...told.map(({ to }) => to), until) - Math.min(...told.map(({ from }) => from))
  return told.length === 0 ? {} : { during }
}

/** What was counted in the versions that do not have a repair, which run on until that comes out. */
const without = (repairedIn: Version, counts: readonly InVersion[]): Counted => {
  const has = isIn(repairedIn)
  const those = counts.filter((count) => !has(count))
  const { during = 0 } = lasted(those, repairedIn.cameOut)
  return { ...total(those), ...(during > 0 ? { during } : {}) }
}

export const Problem = {
  without,

  /** Whether an error makes a problem, by its known sentence, or null for an unknown error. */
  isMadeBy: (sentence: KnownSentence | null): boolean => sentence?.owner !== 'user',

  /**
   * Where a problem stands. An agent only says that it is repaired; what was counted decides.
   * The pause is the longest that no error came before another one did.
   */
  standing: (handling: Handling, counts: readonly InVersion[], pause = 0): Standing => {
    if (typeof handling === 'string') return { state: handling }

    const { repairedIn, foundProven } = handling
    const has = isIn(repairedIn)
    const having = counts.filter((count) => has(count) && (count.runs > 0 || count.errors > 0))
    const { errors, runs } = total(having)
    const before = { ...without(repairedIn, counts), pause }
    const since = { runs, ...lasted(having) }
    const expected = Proof.expected(before, since)
    if (errors > 0) return { state: 'back', expected, came: errors }

    // Older versions run on, so what was proven could look unproven again. It is not.
    const share = Proof.share(before, since)
    if (foundProven !== null || share >= 1) {
      return { state: 'proven', expected: Math.max(expected, foundProven?.expected ?? 0) }
    }
    if (having.length === 0) return { state: 'repaired' }

    return {
      state: 'being proven',
      expected,
      thirds: Math.floor(3 * share),
      runs,
      needed: Proof.runsNeeded(before),
      since: Math.min(...having.map(({ version, told }) => told?.from ?? version.cameOut)),
      lasts: Proof.lastsNeeded(before),
      ...(Proof.isUnforeseen(before) ? { isUnforeseen: true } : {}),
    }
  },

  /** How each state is known, which a page shows before it says what the state is. */
  known: {
    new: 'counted',
    'only counted': 'decided',
    closed: 'decided',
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
