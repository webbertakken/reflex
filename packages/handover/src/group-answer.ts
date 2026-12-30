import { Count } from './count.ts'
import type { HappenedGroup, NamedCount } from './happenings.ts'
import { NamesShown } from './names-shown.ts'
import { Share } from './share.ts'
import { Wording } from './wording.ts'

/** One of the things that a number is made of. */
export type PartOfAnswer = Pick<NamedCount, 'at' | 'now' | 'path' | 'verdict' | 'each'> & {
  /** Without what all of them begin with. */
  readonly name: string
  /** How much of the whole it is, of 1, or null where they are not parts of the number. */
  readonly share: number | null
  /** As in `72 %` and `4`. */
  readonly says: string
}

/** What a group says to the question of its makers: a number, and what that is made of most. */
export type GroupAnswer = Pick<
  HappenedGroup,
  'name' | 'now' | 'was' | 'says' | 'turn' | 'changed' | 'each' | 'isQuiet' | 'isSeen'
> & {
  /** The question, or null of what nobody named. */
  readonly question: string | null
  /** Which names its number counts, when that is not all of them. */
  readonly counts: string | null
  /** What came most in it, or none where that is all one thing. */
  readonly most: readonly PartOfAnswer[]
  /** How many others there are. */
  readonly others: number
}

const MOST = 3

/** Of fewer than these a share is no fact. */
const ENOUGH = 20

const SEPARATORS = [' · ', ': ']

/** What a name begins with, as in `Heavy jobs started · `, or nothing. */
const beginningOf = (name: string): string => {
  const ends = SEPARATORS.flatMap((one) => {
    const at = name.indexOf(one)
    return at < 0 ? [] : [at + one.length]
  })
  return ends.length === 0 ? '' : name.slice(0, Math.min(...ends))
}

/** Leaves out what all of these names begin with, for it says nothing of one of them. */
export const shortNames = (names: readonly string[]): ((name: string) => string) => {
  const [first = '', ...others] = names
  const beginning = beginningOf(first)
  const isShared =
    beginning !== '' && others.length > 0 && others.every((name) => name.startsWith(beginning))
  if (!isShared) return (name) => name

  const rest = (name: string) => name.slice(beginning.length)
  const further = shortNames(names.map(rest))
  return (name) => further(rest(name))
}

export const GroupAnswer = {
  of: (group: HappenedGroup): GroupAnswer => {
    const {
      name,
      means,
      now,
      was,
      says,
      turn,
      changed,
      each,
      isQuiet,
      isSeen,
      counts,
      holds,
      counted,
    } = group
    // A number that is one name alone is made of nothing, so the others stand beside it.
    const parts =
      counted.length > 1 || counts === null
        ? counted
        : holds.filter((one) => !counted.includes(one))
    const isWhole = parts === counted && parts.reduce((sum, one) => sum + one.now, 0) === now
    const inOrder = parts.toSorted((one, other) => other.now - one.now)
    const shorten = shortNames(parts.map((one) => one.name))
    const isOne = counts === null && parts.length === 1
    const most = isOne ? [] : inOrder.slice(0, MOST)
    return {
      name,
      question: means,
      now,
      was,
      says,
      turn,
      changed,
      each,
      isQuiet,
      isSeen,
      counts: counts && Wording.text(NamesShown.counted(counts)),
      most: most.map((one) => {
        const share = isWhole ? one.now / now : null
        return {
          name: shorten(one.name),
          at: one.at,
          path: one.path,
          verdict: one.verdict,
          each: one.each,
          now: one.now,
          share,
          says: share === null || now < ENOUGH ? Count.inDigits(one.now) : Share.says(share),
        }
      }),
      others: isOne ? 0 : parts.length - most.length,
    }
  },
} as const
