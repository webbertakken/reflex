import { Count } from './count.ts'
import type { HappenedGroup } from './happenings.ts'
import { say, type Wording } from './wording.ts'

/** A group with no more names than this stands as its makers wrote it, for that can be seen at once. */
const AT_ONCE = 12

/** Which names of a group stand on a page: docs/specs/004-interface-design/pages.md, "The page of a group". */
export const NamesShown = {
  /** A small group as its makers wrote it, and of a larger one what changed and then what came most. */
  of: ({ means, holds }: HappenedGroup, most: number): HappenedGroup['holds'] =>
    means !== null && holds.length <= AT_ONCE
      ? holds
      : holds
          .toSorted(
            (one, other) =>
              Number(other.verdict !== null) - Number(one.verdict !== null) || other.now - one.now,
          )
          .slice(0, most),

  /** The names that a number counts, or how many when nobody would read them all. */
  counted: (counts: readonly string[]): Wording =>
    counts.length > AT_ONCE
      ? say`It counts ${Count.of(counts.length, 'name')} of these only.`
      : say`It counts ${counts.join(', ')} only.`,
} as const
