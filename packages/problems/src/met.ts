import type { KnownSentence } from './known-sentence.ts'
import { Lost } from './lost.ts'
import type { InVersion } from './problem.ts'

/** Where fewer than one in so many meet an error, it can wait though it goes on (default). */
const FEW_OF = 1000

type Having = {
  readonly versions: readonly InVersion[]
  /** Its errors come in no run, so nobody knows how many meet it. */
  readonly isOutsideRuns?: true
}

type Harming = {
  /** What the makers say that somebody loses at its step. */
  readonly harm: string | null
  readonly sentence: KnownSentence | null
}

/** Errors, and the runs of the versions that have them. */
export type Met = { readonly errors: number; readonly runs: number }

const total = (counts: readonly number[]): number => counts.reduce((sum, count) => sum + count, 0)

/** How many of those who use a project meet a problem: docs/specs/007-problems/problems.md, "What hits very few". */
export const Met = {
  /** Null where nobody counted the runs in which it comes. */
  of: ({ versions, isOutsideRuns }: Having): Met | null => {
    if (isOutsideRuns) return null
    const having = versions.filter(({ errors }) => errors > 0)
    const errors = total(having.map((one) => one.errors))
    const runs = total(having.map((one) => one.runs))
    // More errors than runs came in no run at all, as from a job of a server.
    const isApart = having.some(({ told }) => told !== undefined) && errors > runs
    return runs === 0 || isApart ? null : { errors, runs }
  },

  /** Whether hardly anybody meets it, and its makers name nothing that somebody could not do. */
  isByFew: (problem: Having & Harming): boolean => {
    // What the makers say of a step is of an error that nobody knows.
    if (problem.sentence === null && Lost.isByNobody(problem.harm)) return true
    const met = problem.harm === null ? Met.of(problem) : null
    return met !== null && met.runs > met.errors * FEW_OF
  },
} as const
