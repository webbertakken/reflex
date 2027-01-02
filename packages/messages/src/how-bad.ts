/** What its makers call bad, by how often it came. */
type Bad = {
  readonly count: number
  /** The first word of each event that it is made of. */
  readonly kinds: readonly string[]
  /** Whether it got done after all, only later. */
  readonly isLate: boolean
}

/** What a project is there for: how much of it there was, or null where nobody knows, and its kinds of event. */
export type ThereFor = { readonly count: number | null; readonly kinds: ReadonlySet<string> }

/** From one in so many on, whoever uses a project meets it soon enough to call it broken (default). */
const MANY = 100

/** Where nobody knows of how many it is one, it stands behind what is known to hit one in a hundred. */
const UNKNOWN = MANY + 1

/** What was only late got done after all, so it stands behind all that never did, however many it was. */
const LATE = Number.MAX_SAFE_INTEGER

/** So often it has to have come before it is told by itself (default). */
const FEWEST = 10

/** So much of what a project is there for has to be bad before its makers hear of it by itself (default). */
const FELT = { share: 1 / 20, least: 3 } as const

/** What did the most harm, by one rule for every page: docs/specs/006-counting/names.md, "What did the most harm". */
export const HowBad = {
  MANY,

  UNKNOWN,

  LATE,

  FEWEST,

  /** Whether it hits enough of what the project is there for, of which there was so much. */
  isFelt: (count: number, all: number): boolean => count >= Math.max(FELT.least, all * FELT.share),

  /** One in so many of what the project is there for was that, where it is of the same kind. */
  among: ({ count, kinds, isLate }: Bad, thereFor: ThereFor): number => {
    if (isLate) return LATE
    return thereFor.count !== null && count > 0 && kinds.every((kind) => thereFor.kinds.has(kind))
      ? thereFor.count / count
      : UNKNOWN
  },

  /** To sort by: what did the most harm comes first, and what hardly ever came last. */
  first:
    (thereFor: ThereFor) =>
    (one: Bad, other: Bad): number =>
      Number(one.count < FEWEST) - Number(other.count < FEWEST) ||
      HowBad.among(one, thereFor) - HowBad.among(other, thereFor),
} as const
