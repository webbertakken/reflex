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

  /** How many came just before something began. Reflex never says that one of them did it. */
  within: ({ before, began }: Ends): Wording => {
    if (before === null) return say`It was over in its first round, so nobody knows since when.`
    if (before.commit === began.commit)
      return say`No commit did it: the round before was of the same.`

    const many = before.nth === null || began.nth === null ? 0 : began.nth - before.nth
    if (many < 1) return say`Nobody knows how many commits came just before that.`
    return many === 1
      ? say`One commit came just before that.`
      : say`${Count.of(many, 'commit')} came just before that.`
  },
} as const
