import { Budget } from './measured.ts'

/** Whether a measurement was over its budget in one round, and what that budget was then. */
export type Judged = { readonly isOver: boolean; readonly budget: Budget | null }

type Counted = {
  /** How many rounds were over since the first that was. */
  readonly over: number
  /** How many there were since then. */
  readonly of: number
}

/** From the first round in which something was over its budget to the proof that it no longer is. */
export type Spell = Counted & {
  readonly from: number
  /** The round with which that was more than chance. */
  readonly told: number
  /** The round with which its end was proven, or null before that. */
  readonly mended: number | null
  /** The round with which it was over its budget again though it had been repaired, or null. */
  readonly again: number | null
  /** How many in a row were within the budget at last, and since its repair. */
  readonly within: number
}

/** Chance explains what is told, and what is proven, at most once in so many times. */
const WRONG_ONCE_IN = 20

/** One round alone says nothing, whether it is over or within. */
const FEWEST = 2

/** So many rounds tell how often something is over by chance. */
const BEFORE = 20

/** What a computer makes of a product is not always what it is. */
const ALMOST = 1e-9

const isRuledOut = (chance: number): boolean => chance * WRONG_ONCE_IN <= 1 + ALMOST

/** Whether so many in a row are more than chance, after what the rounds before them were. */
const isMoreThanChance = (row: number, before: readonly Judged[]): boolean => {
  const over = before.filter(({ isOver }) => isOver).length
  const chance = (over + 1) / (before.length + 2)
  return row >= FEWEST && (before.length === 0 || isRuledOut(chance ** row))
}

/**
 * How many rounds within the budget prove that something ended, or null when no number will do.
 * The first round that was over only starts the clock, as in docs/research/proof.md.
 */
const needed = ({ over, of }: Counted): number | null => {
  const [after, among] = [over - 1, of - 1]
  if (after <= 0) return null

  let [chance, rounds] = [1, 0]
  while (!isRuledOut(chance)) {
    rounds += 1
    chance *= (among - after + rounds) / (among + rounds)
  }
  return Math.max(rounds, FEWEST)
}

/** How many rounds in a row were over at the end of these. */
const rowAtEnd = (rounds: readonly Judged[]): number =>
  rounds.length - 1 - rounds.findLastIndex(({ isOver }) => !isOver)

/** Where something stands after a round. */
type Now = {
  readonly spells: readonly Spell[]
  readonly open: Spell | null
  /** What was before a repair, a proof or another budget does not tell how chance goes after it. */
  readonly since: number
}

const goOn = (open: Spell, isOver: boolean, isRepaired: boolean): Spell => {
  const within = isOver ? 0 : (isRepaired ? 0 : open.within) + 1
  return { ...open, over: open.over + Number(isOver), of: open.of + 1, within }
}

const isMended = ({ over, of, within }: Spell): boolean => {
  const rounds = needed({ over, of: of - within })
  return rounds !== null && within >= rounds
}

/** docs/specs/015-measurements/measurements.md, "When it is over its budget". */
export const OverBudget = {
  needed,

  /**
   * Every time that something was over its budget for longer than chance explains, the first one
   * first. A repair counts from the round of this number on.
   */
  spells: (rounds: readonly Judged[], repairedFrom: number | null = null): readonly Spell[] => {
    const after = ({ spells, open, since }: Now, { isOver, budget }: Judged, nth: number): Now => {
      const isRepaired = nth === repairedFrom
      const isAnew = isRepaired || !Budget.isSame(rounds[nth - 1]?.budget ?? null, budget)
      const start = isAnew ? nth : since
      const row = rowAtEnd(rounds.slice(start, nth + 1))
      const from = nth + 1 - row
      const isTold = isMoreThanChance(row, rounds.slice(Math.max(start, from - BEFORE), from))

      if (open === null) {
        const begun = { from, told: nth, mended: null, again: null, over: row, of: row, within: 0 }
        return { spells, open: isTold ? begun : null, since: start }
      }

      const next = goOn(open, isOver, isRepaired)
      if (isMended(next)) {
        const mended = { ...next, mended: nth }
        return { spells: [...spells, mended], open: null, since: nth + 1 - next.within }
      }
      const isAgain = isTold && repairedFrom !== null && from >= repairedFrom && from > open.from
      return { spells, open: isAgain ? { ...next, again: next.again ?? nth } : next, since: start }
    }

    const { spells, open } = rounds.reduce<Now>(after, { spells: [], open: null, since: 0 })
    return open === null ? spells : [...spells, open]
  },
} as const
