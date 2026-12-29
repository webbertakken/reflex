import type { InRoundKept, MeasurementNow } from '@reflex/ledger'
import { Budget, Measured, Standing } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Commits } from './commits.ts'
import { Count } from './count.ts'

/** What a round is on its line. One that is not pushed is apart, for it counts for nothing. */
export type DotOfRound = {
  readonly value: number
  readonly stands: 'over' | 'within' | 'somewhere under' | 'somewhere over' | 'apart'
}

/** From one dot to another, both of which are in it. */
type Level = { readonly from: number; readonly to: number; readonly value: number }

/** The last rounds of a measurement, of which every number is the place of a dot: "The line". */
export type RoundsLine = {
  readonly dots: readonly DotOfRound[]
  /** The middle of each stretch. */
  readonly middles: readonly Level[]
  /** What was allowed, for as long as it was. */
  readonly budgets: readonly Level[]
  /** What is allowed now, in the two halves of its name, or null without a budget. */
  readonly budget: readonly [string, string] | null
  /** The dot with which it went over its budget, or moved lately, and the commit of that. */
  readonly began: { readonly at: number; readonly commit: string } | null
  /** When the first and the last of them were measured. */
  readonly ends: readonly [string, string]
  /** Whether what is twice as much is as far away everywhere, so that a wild one leaves room for the others. */
  readonly isInTimes: boolean
  /** In how many rounds it was over, for whoever does not see it. */
  readonly says: string
}

/** From so many times its budget on, the others would lie on top of each other. */
const TOO_HIGH = 5

/** More letters than this have no room beside the line. */
const MOST_LETTERS = 11

const isOver = ({ budget, measured }: InRoundKept): boolean =>
  budget !== null && Budget.isOver(budget, measured) === true

const standsIn = (round: InRoundKept): DotOfRound['stands'] => {
  if (!round.isPushed) return 'apart'
  if (isOver(round)) return 'over'
  if ('is' in round.measured) return 'within'
  return 'under' in round.measured ? 'somewhere under' : 'somewhere over'
}

const budgetsOf = (rounds: readonly InRoundKept[]): readonly Level[] =>
  rounds.reduce<readonly Level[]>((levels, { budget }, at) => {
    if (budget === null) return levels
    const [last, value] = [levels.at(-1), Budget.allowed(budget)]
    return last?.to === at - 1 && last.value === value
      ? [...levels.slice(0, -1), { ...last, to: at }]
      : [...levels, { from: at, to: at, value }]
  }, [])

const nameOf = (budget: Budget, unit: string | null): readonly [string, string] => {
  const allowed = { is: Budget.allowed(budget) }
  const whole = Amount.of(allowed, unit)
  return [
    'atMost' in budget ? 'budget' : 'at least',
    whole.length > MOST_LETTERS ? Amount.of(allowed, null) : whole,
  ]
}

const isHigh = (rounds: readonly InRoundKept[], budget: Budget | null): boolean => {
  const all = rounds.map(({ measured }) => measured)
  const of = budget === null ? Measured.bound(Measured.middle(all)) : Budget.allowed(budget)
  return of > 0 && Math.max(...all.map(Measured.bound)) > TOO_HIGH * of
}

const saysOf = (many: number, over: number, budget: Budget | null): string => {
  if (many === 0) return 'no round that counts'
  const rounds = Count.of(many, 'round')
  return budget === null
    ? `${rounds}, without a budget`
    : `over its budget in ${Count.inDigits(over)} of ${rounds}`
}

/** docs/specs/015-measurements/measurements.md, "One measurement". */
export const RoundsLine = {
  /** The line of these, which are its last ones, the first one first. */
  of: (
    { standing, unit }: Pick<MeasurementNow, 'standing' | 'unit'>,
    rounds: readonly InRoundKept[],
    clock: Clock,
  ): RoundsLine => {
    const { budget, stretches, spell } = standing
    const counting = rounds.flatMap(({ isPushed }, at) => (isPushed ? [at] : []))
    // A stretch counts from the first round that was looked at, which may be long before these.
    const before = (stretches.at(-1)?.to ?? -1) + 1 - counting.length

    const middles = stretches.flatMap(({ from, to, middle }) => {
      const those = counting.slice(Math.max(0, from - before), Math.max(0, to + 1 - before))
      const value = Measured.bound(middle)
      return those
        .slice(0, 1)
        .map((first) => ({ from: first, to: Math.max(...those), value, isWhole: from >= before }))
    })

    const isTold =
      (spell !== null && spell.ended === null) || Standing.movedLately(standing, clock.now) !== null
    const began = middles
      .slice(isTold ? -1 : middles.length)
      .filter(({ from, isWhole }) => from > 0 && isWhole)
      .flatMap(({ from }) =>
        rounds
          .slice(from, from + 1)
          .map(({ commit }) => ({ at: from, commit: Commits.short(commit) })),
      )

    const over = rounds.filter((round) => round.isPushed && isOver(round)).length
    const at = rounds.map((round) => clock.moment(round.at))
    return {
      dots: rounds.map((round) => ({
        value: Measured.bound(round.measured),
        stands: standsIn(round),
      })),
      middles: middles.map(({ from, to, value }) => ({ from, to, value })),
      budgets: budgetsOf(rounds),
      budget: budget && nameOf(budget, unit),
      began: began[0] ?? null,
      ends: [at.slice(0, 1).join(''), at.slice(-1).join('')],
      isInTimes: isHigh(rounds, budget),
      says: saysOf(counting.length, over, budget),
    }
  },
} as const
