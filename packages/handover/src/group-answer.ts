import { Count } from './count.ts'
import type { HappenedGroup, NamedCount } from './happenings.ts'
import { HowMuch, type Judged } from './how-much.ts'
import { NamesShown } from './names-shown.ts'
import { Share } from './share.ts'
import { takenOf, throughOf } from './through.ts'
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
  'name' | 'now' | 'was' | 'says' | 'turn' | 'changed' | 'each' | 'isQuiet' | 'isSeen' | 'byFew'
> & {
  /** What its number counts, as in `games`, or null where nobody says. */
  readonly of: string | null
  /** Whether it says something to whoever reads it, or stands behind a press with its number alone. */
  readonly isTelling: boolean
  /** As in `1,200`, or `10 of 42` of steps that follow on each other. */
  readonly often: string
  /** Whether what it is made of are such steps, which stand in their order. */
  readonly isInOrder: boolean
  /** The question, or null of what nobody named. */
  readonly question: string | null
  /** Whether it turned for the better, where its makers say what more of it is. */
  readonly judged: Judged
  /** Which names its number counts, when that is not all of them. */
  readonly counts: string | null
  /** What came most in it, or none where that is all one thing. */
  readonly most: readonly PartOfAnswer[]
  /** How many others there are. */
  readonly others: number
}

const MOST = 3

/** What came less often says nothing of what people do (default). */
const FEWEST = 10

/** Of fewer than these a share is no fact. */
const ENOUGH = 20

/** What a group counts in the word of its makers, for one or for more. */
export const nounOf = (called: HappenedGroup['called'], count: number): string | null =>
  called && called[count === 1 ? 0 : 1]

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

const ofSteps = (group: HappenedGroup, steps: readonly NamedCount[]): GroupAnswer => {
  const { name, means, now, was, says, turn, changed, each, isQuiet, isSeen, byFew, more } = group
  const most = Math.max(1, ...steps.map((step) => step.now))
  return {
    of: null,
    byFew,
    isTelling: means !== null && most >= FEWEST,
    name,
    now,
    was,
    says,
    turn,
    changed,
    each,
    isQuiet,
    isSeen,
    often: throughOf(steps.map((step) => step.now)),
    isInOrder: true,
    judged: HowMuch.judged(turn?.to ?? null, more),
    question: means,
    counts: null,
    most: takenOf(steps, (step) => step.now).map((step) => ({
      name: step.name,
      at: step.at,
      path: null,
      verdict: step.verdict,
      each: step.each,
      now: step.now,
      share: step.now / most,
      says: Count.inDigits(step.now),
    })),
    others: 0,
  }
}

export const GroupAnswer = {
  /** Those of which something came. Of steps that may be the first alone. */
  thatCame: (answers: readonly GroupAnswer[]): readonly GroupAnswer[] =>
    answers.filter(({ now, isInOrder, most }) =>
      isInOrder ? most.some((step) => step.now > 0) : now > 0,
    ),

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
      steps,
      called,
      byFew,
      more,
    } = group
    if (steps !== null) return ofSteps(group, steps)
    // A number that is one name alone is made of nothing, so the others stand beside it.
    const parts =
      counted.length > 1 || counts === null
        ? counted
        : holds.filter(({ name: its }) => !counted.some((one) => one.name === its))
    const isWhole = parts === counted && parts.reduce((sum, one) => sum + one.now, 0) === now
    const inOrder = parts.toSorted((one, other) => other.now - one.now)
    const shorten = shortNames(parts.map((one) => one.name))
    // One thing under the name of the group says nothing, and the only place that somebody came from does.
    const isOne =
      counts === null && parts.length === 1 && holds.some((one) => one.name === parts[0]?.name)
    const most = isOne ? [] : inOrder.slice(0, MOST)
    // Nought is no answer to whoever sees that something of it came.
    const isOfOthers = now === 0 && !was && !isQuiet
    return {
      of: isOfOthers ? 'of what it counts' : nounOf(called, now),
      byFew,
      isTelling: means !== null && more !== 'bad' && now >= FEWEST,
      name,
      often: Count.inDigits(now),
      isInOrder: false,
      judged: HowMuch.judged(turn?.to ?? null, more),
      question: means,
      now,
      was,
      says: isOfOthers ? Count.inDigits(now) : says,
      turn: isOfOthers ? null : turn,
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
