import type { RoundOf } from '@reflex/ledger'
import { Count } from './count.ts'
import { say, type Part, type Wording } from './wording.ts'

/** A commit is known by its beginning. */
const SHORT = 7

const short = (commit: string): string => commit.slice(0, SHORT)

type Ends = { readonly before: RoundOf | null; readonly began: RoundOf }

/** Commits, and what lies between two of them. */
export const Commits = {
  short,

  part: (commit: string): Part => ({ is: 'version', text: short(commit) }),

  /** Those between two rounds as git writes them, or null when nobody knows the first of them. */
  range: ({ before, began }: Ends): string | null =>
    before === null || before.commit === began.commit
      ? null
      : `${short(before.commit)}..${short(began.commit)}`,

  /** Between which commits something began. Reflex never says that one of them did it. */
  within: ({ before, began }: Ends): Wording => {
    if (before === null) return say`It was over in its first round, so nobody knows since when.`
    if (before.commit === began.commit)
      return say`No commit did it: the round before was of the same.`

    const many = before.nth === null || began.nth === null ? null : began.nth - before.nth
    if (many === 1)
      return say`That began at ${Commits.part(began.commit)}, the only commit since the round before.`
    const those = many === null || many < 1 ? 'commits' : Count.of(many, 'commit')
    return say`That began within the ${those} from ${Commits.part(before.commit)} to ${Commits.part(began.commit)}.`
  },
} as const
