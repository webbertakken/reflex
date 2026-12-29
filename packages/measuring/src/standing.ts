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

/** The rounds that have a repair in them. */
export type SinceRepair = {
  readonly rounds: number
  readonly over: number
  /** Whether it was over its budget again for longer than chance explains. */
  readonly isBack: boolean
}

/** All that the rounds of a measurement tell, whenever somebody asks. */
export type Standing = {
  /** What it is allowed to be now, or null without that. */
  readonly budget: Budget | null
  readonly isOverNow: boolean
  /** Every time that it was over its budget, of which the last one may go on. */
  readonly spells: readonly Spell[]
  /** When its last proof came, or null without one. */
  readonly mendedAt: number | null
  /** Of the rounds that tell how often chance has it over: how many were, and how many there are. */
  readonly over: number
  readonly of: number
  /** How many times its budget the middle of its last spell is, or null without one. */
  readonly timesBudget: number | null
  /** What the rounds with its repair were, of which there are none without one. */
  readonly repair: SinceRepair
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

/** The rounds since the last proof, since something settled it, or since the budget became what it is. */
const calmOf = <One extends InRound>(
  rounds: readonly One[],
  mended: Spell | undefined,
  settled: number,
): readonly One[] => {
  const budget = rounds.at(-1)?.budget ?? null
  const changed = rounds.findLastIndex((round) => !Budget.isSame(round.budget, budget)) + 1
  const proven = mended === undefined ? 0 : mended.from + mended.of - mended.within
  return rounds.slice(Math.max(changed, proven, settled, rounds.length - LATELY))
}

/** Rounded to two figures, and never to what would not hold. */
const roundedTo = (number: number, round: (number: number) => number): number => {
  if (number === 0) return 0
  const size = 10 ** (Math.floor(Math.log10(number)) - 1)
  return Number((round(Number((number / size).toPrecision(12))) * size).toPrecision(2))
}

const timesBudget = (rounds: readonly InRound[], { from, of, within }: Spell): number | null => {
  const during = rounds.slice(from, from + of - within)
  const budgets = during.flatMap(({ budget }) => (budget === null ? [] : [Budget.allowed(budget)]))
  const allowed = Number(budgets.at(-1))
  const middle = Measured.bound(Measured.middle(during.map(({ measured }) => measured)))
  return allowed === 0 ? null : middle / allowed
}

const sinceRepair = (
  judged: readonly { readonly isOver: boolean }[],
  repairedFrom: number,
  spell: Spell | undefined,
): SinceRepair => {
  const having = judged.slice(repairedFrom)
  return {
    rounds: having.length,
    over: having.filter(({ isOver: was }) => was).length,
    isBack: spell !== undefined && (spell.again !== null || spell.from >= repairedFrom),
  }
}

const wouldHold = (rounds: readonly InRound[], budget: Budget): Budget => {
  const sorted = rounds.map(({ measured }) => measured).toSorted(Measured.inOrder)
  const outside = Math.floor(sorted.length / LATELY)
  const bounds = sorted.map(Measured.bound)
  return 'atMost' in budget
    ? { atMost: roundedTo(Number(bounds.at(-1 - outside)), Math.ceil) }
    : { atLeast: roundedTo(Number(bounds.at(outside)), Math.floor) }
}

/** Those that began before a round, of which a last one that is too short belongs to the one before it. */
const before = (
  stretches: readonly Stretch[],
  from: number,
): readonly Pick<Stretch, 'from' | 'to'>[] => {
  const all = stretches.filter((one) => one.from < from)
  const isShort = all.length > 1 && all.slice(-1).some((one) => from - one.from < Moves.fewest)
  const kept = isShort ? all.slice(0, -1) : all
  return kept.map((one, nth) => (nth === kept.length - 1 ? { ...one, to: from - 1 } : one))
}

/** While something is over its budget one stretch runs from the first round that was, so that it has one beginning. */
const asOver = (
  rounds: readonly InRound[],
  stretches: readonly Stretch[],
  from: number,
): readonly Stretch[] =>
  [...before(stretches, from), { from, to: rounds.length - 1 }].map((one) => ({
    from: one.from,
    to: one.to,
    middle: Measured.middle(rounds.slice(one.from, one.to + 1).map(({ measured }) => measured)),
  }))

/** What it was between its moves, by the last rounds. */
const stretchesOf = (rounds: readonly InRound[], spell: Spell | undefined): readonly Stretch[] => {
  const first = Math.max(0, rounds.length - LOOKED_AT)
  const lately = rounds.slice(first).map(({ measured }) => measured)
  const moves = Moves.stretches(lately).map((one) => ({
    ...one,
    from: one.from + first,
    to: one.to + first,
  }))
  return spell?.mended === null ? asOver(rounds, moves, spell.from) : moves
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
   * of it is good, which a budget says by itself. A repair counts from the round of this number on,
   * which may be the next one that comes, and so does what settled how near it is to its budget.
   */
  of: (
    rounds: readonly InRound[],
    said: {
      readonly isMoreGood: boolean | null
      readonly repairedFrom?: number | null
      readonly settledFrom?: number
    },
  ): Standing => {
    const budget = rounds.at(-1)?.budget ?? null
    const isMoreGood = budget === null ? said.isMoreGood : 'atLeast' in budget

    const judged = rounds.map((round) => ({ ...round, isOver: isOver(round) }))
    const repairedFrom = said.repairedFrom ?? null
    const spells = OverBudget.spells(judged, repairedFrom)
    const spell = spells.at(-1)
    const mended = spells.findLast((one) => one.mended !== null)
    const calm = calmOf(judged, mended, said.settledFrom ?? 0)
    const over = calm.filter((round) => round.isOver).length

    const stretches = stretchesOf(rounds, spell)

    return {
      budget,
      isOverNow: judged.at(-1)?.isOver ?? false,
      spells,
      mendedAt: rounds[mended?.mended ?? -1]?.at ?? null,
      over,
      of: calm.length,
      timesBudget: spell === undefined ? null : timesBudget(rounds, spell),
      repair: sinceRepair(judged, repairedFrom ?? judged.length, spell),
      wouldHold:
        budget !== null && over >= TOO_OFTEN && !isOpen({ spells })
          ? wouldHold(calm, budget)
          : null,
      stretches,
      moved: moveOf(rounds, stretches, isMoreGood),
      swing: Moves.swing(
        rounds
          .slice(stretches.at(-1)?.from)
          .slice(-LATELY - 1)
          .map(({ measured }) => measured),
      ),
      machine: Machine.explains(judged.slice(isOpen({ spells }) ? spell?.from : -LATELY)),
    }
  },

  /** What it moved lately, or null when that is long ago. */
  movedLately: ({ moved }: Pick<Standing, 'moved'>, now: number): Move | null =>
    moved !== null && now - moved.at < TOLD_FOR ? moved : null,

  state: (standing: Standing, now: number): State => {
    const { budget, isOverNow, over, moved, mendedAt } = standing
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
    return budget === null ? 'kept' : 'within'
  },
} as const
