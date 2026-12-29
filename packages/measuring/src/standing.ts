import { Machine } from './machine.ts'
import { Budget, Measured } from './measured.ts'
import { Moves, type Stretch } from './moves.ts'
import { OverBudget, type Spell } from './over-budget.ts'

/** What one round says of a measurement. */
export type InRound = {
  readonly at: number
  readonly measured: Measured
  readonly budget: Budget | null
  /** How fast its machine was beside the reference, or null when nobody told. */
  readonly speed: number | null
}

export type State = 'over' | 'too close' | 'over once' | 'worse' | 'back' | 'within' | 'kept'

/** What went from one stretch of rounds to the next, and when. */
export type Move = {
  readonly at: number
  readonly was: Measured
  readonly is: Measured
  /** Null where nobody said which way is good. */
  readonly isWorse: boolean | null
}

/** All that the rounds of a measurement tell, whenever somebody asks. */
export type Standing = {
  readonly hasBudget: boolean
  readonly isOverNow: boolean
  /** Every time that it was over its budget, of which the last one may go on. */
  readonly spells: readonly Spell[]
  /** When its last proof came, or null without one. */
  readonly mendedAt: number | null
  /** Of the rounds that tell how often chance has it over: how many were, and how many there are. */
  readonly over: number
  readonly of: number
  /** The budget that would have held nearly all of those, when it is too close to tell. */
  readonly wouldHold: Budget | null
  readonly stretches: readonly Stretch[]
  readonly moved: Move | null
  /** How many times as much it is from one round to the next while nothing moves. */
  readonly swing: number | null
  readonly machine: ReturnType<typeof Machine.explains>
}

const DAY = 86_400_000
/** What moved, or was proven, is told for so long. */
const TOLD_FOR = 14 * DAY

const LOOKED_AT = 60
const LATELY = 20

/** So often over in the last twenty, and nobody can say whether a budget holds. */
const TOO_OFTEN = 3

const isOver = ({ budget, measured }: InRound): boolean =>
  budget !== null && Budget.isOver(budget, measured) === true

/** The rounds since the last proof, or since the budget became what it is. */
const calmOf = <One extends InRound>(
  rounds: readonly One[],
  mended: Spell | undefined,
): readonly One[] => {
  const budget = rounds.at(-1)?.budget ?? null
  const changed = rounds.findLastIndex((round) => !Budget.isSame(round.budget, budget)) + 1
  const proven = mended === undefined ? 0 : mended.from + mended.of - mended.within
  return rounds.slice(Math.max(changed, proven, rounds.length - LATELY))
}

/** Rounded to two figures, and never to what would not hold. */
const roundedTo = (number: number, round: (number: number) => number): number => {
  if (number === 0) return 0
  const size = 10 ** (Math.floor(Math.log10(number)) - 1)
  return Number((round(Number((number / size).toPrecision(12))) * size).toPrecision(2))
}

const wouldHold = (rounds: readonly InRound[], budget: Budget): Budget => {
  const sorted = rounds.map(({ measured }) => measured).toSorted(Measured.inOrder)
  const outside = Math.floor(sorted.length / LATELY)
  const bounds = sorted.map(Measured.bound)
  return 'atMost' in budget
    ? { atMost: roundedTo(Number(bounds.at(-1 - outside)), Math.ceil) }
    : { atLeast: roundedTo(Number(bounds.at(outside)), Math.floor) }
}

const moveOf = (
  rounds: readonly InRound[],
  stretches: readonly Stretch[],
  isMoreGood: boolean | null,
): Move | null => {
  const [was, is] = stretches.slice(-2)
  const at = is === undefined ? undefined : rounds[is.from]?.at
  if (was === undefined || is === undefined || at === undefined) return null

  const isMore = Measured.inOrder(is.middle, was.middle) > 0
  return {
    at,
    was: was.middle,
    is: is.middle,
    isWorse: isMoreGood === null ? null : isMore !== isMoreGood,
  }
}

const isOpen = ({ spells }: Pick<Standing, 'spells'>): boolean => spells.at(-1)?.mended === null

/** docs/specs/015-measurements/measurements.md, "When it is over its budget". */
export const Standing = {
  /**
   * What the rounds of a measurement tell, the first one first. The makers may have said whether more
   * of it is good, which a budget says by itself.
   */
  of: (
    rounds: readonly InRound[],
    said: { readonly isMoreGood: boolean | null; readonly repairedFrom?: number | null },
  ): Standing => {
    const budget = rounds.at(-1)?.budget ?? null
    const isMoreGood = budget === null ? said.isMoreGood : 'atLeast' in budget

    const judged = rounds.map((round) => ({ ...round, isOver: isOver(round) }))
    const spells = OverBudget.spells(judged, said.repairedFrom ?? null)
    const spell = spells.at(-1)
    const mended = spells.findLast((one) => one.mended !== null)
    const calm = calmOf(judged, mended)
    const over = calm.filter((round) => round.isOver).length

    const first = Math.max(0, rounds.length - LOOKED_AT)
    const lately = rounds.slice(first).map(({ measured }) => measured)
    const stretches = Moves.stretches(lately).map((one) => ({
      ...one,
      from: one.from + first,
      to: one.to + first,
    }))

    return {
      hasBudget: budget !== null,
      isOverNow: judged.at(-1)?.isOver ?? false,
      spells,
      mendedAt: rounds[mended?.mended ?? -1]?.at ?? null,
      over,
      of: calm.length,
      wouldHold:
        budget !== null && over >= TOO_OFTEN && !isOpen({ spells })
          ? wouldHold(calm, budget)
          : null,
      stretches,
      moved: moveOf(rounds, stretches, isMoreGood),
      swing: Moves.swing(
        lately.slice((stretches.at(-1)?.from ?? first) - first).slice(-LATELY - 1),
      ),
      machine: Machine.explains(judged.slice(isOpen({ spells }) ? spell?.from : -LATELY)),
    }
  },

  state: (standing: Standing, now: number): State => {
    const { hasBudget, isOverNow, over, moved, mendedAt } = standing
    if (isOpen(standing)) return 'over'
    if (over >= TOO_OFTEN) return 'too close'
    if (isOverNow) return 'over once'
    // What was proven is known better than a move that began before it.
    const lately = [mendedAt, moved?.isWorse === true ? moved.at : null].map((at) =>
      at !== null && now - at < TOLD_FOR ? at : -Infinity,
    )
    const [mended = -Infinity, worse = -Infinity] = lately
    if (worse > mended) return 'worse'
    if (mended > -Infinity) return 'back'
    return hasBudget ? 'within' : 'kept'
  },
} as const
