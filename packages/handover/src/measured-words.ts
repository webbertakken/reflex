import type { MeasuredProblem, OverKept, ProblemInNews } from '@reflex/ledger'
import { Budget } from '@reflex/measuring'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { say, type Wording } from './wording.ts'

/** A commit is known by its beginning. */
const SHORT = 7

const DIGITS = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 3 })

/** A measurement of a problem, as a row. */
export type MeasuredTold = {
  readonly name: string
  /** The middle of the rounds since it began, beside what is allowed, as in `73 of 50 ms`. */
  readonly was: string
  /** In how many rounds it was over, as in `20 of 22`. */
  readonly over: string
  /** The command that takes it again, or null. */
  readonly how: string | null
}

/** What was measured of a problem that no error told. */
export type MeasuredThere = {
  readonly rows: readonly MeasuredTold[]
  /** Between which commits it began, as git writes it, or null when nobody knows. */
  readonly range: string | null
}

/** The one that was over its budget first. */
const firstOf = ({ over }: MeasuredProblem): OverKept | undefined =>
  over.toSorted(
    (one, other) => one.standing.spell.began.committed - other.standing.spell.began.committed,
  )[0]

const short = (commit: string): string => commit.slice(0, SHORT)

/** Between which commits it began. Reflex never says that one of them did it. */
const beganWithin = ({ standing: { spell } }: OverKept): Wording => {
  const { before, began } = spell
  if (before === null) return say`It was over in its first round, so nobody knows since when.`
  if (before.commit === began.commit)
    return say`No commit did it: the round before was of the same.`

  const many = before.nth === null || began.nth === null ? null : began.nth - before.nth
  const those = many === null || many < 1 ? 'commits' : Count.of(many, 'commit')
  return say`That began within the ${those} from ${{ is: 'version', text: short(before.commit) }} to ${{ is: 'version', text: short(began.commit) }}.`
}

const amount = (value: number, unit: string | null): string =>
  unit === null ? DIGITS.format(value) : `${DIGITS.format(value)} ${unit}`

const rowOf = (one: OverKept): MeasuredTold => {
  const { timesBudget, budget } = one.standing
  const allowed = budget === null ? null : Budget.allowed(budget)
  const { over, of } = one.standing.spell
  return {
    name: one.name,
    was:
      allowed === null || timesBudget === null
        ? 'over its budget'
        : `${amount(timesBudget * allowed, null)} of ${amount(allowed, one.unit)}`,
    over: `${Count.inDigits(over)} of ${Count.inDigits(of)}`,
    how: one.how,
  }
}

/** The words of a problem that rounds tell: docs/specs/015-measurements/measurements.md, "One problem". */
export const MeasuredWords = {
  /** In how many rounds it was over, since when, and between which commits that began. */
  counted: (measured: MeasuredProblem, clock: Clock): Wording => {
    const first = firstOf(measured)
    if (first === undefined) return say`Its rounds say nothing of it any more.`

    const since = clock.moment(first.standing.spell.began.at)
    const { over, of } = first.standing.spell
    const many =
      measured.over.length === 1
        ? say`${first.name} was over its budget in ${Count.inDigits(over)} of ${Count.of(of, 'round')} since ${since}.`
        : say`${Count.of(measured.over.length, 'measurement')} went over their budget since ${since}.`
    const back =
      measured.over.length === 1
        ? say` It is back within its budget.`
        : say` All are back within it.`
    return say`${many} ${beganWithin(first)}${measured.isOpen ? '' : back}`
  },

  /** Where its repair stands. */
  repair: (commit: string, { standing }: ProblemInNews): Wording => {
    const its = { is: 'version', text: short(commit) } as const
    if (standing.state === 'being proven') {
      return say`${Count.of(standing.runs, 'round')} of the ${Count.inDigits(standing.needed)} that prove ${its} came.`
    }
    if (standing.state === 'back') {
      return say`It was over its budget in ${Count.of(standing.came, 'round')} in spite of ${its}.`
    }
    return standing.state === 'proven'
      ? say`Enough rounds were within the budget after ${its}.`
      : say`The repair is in ${its}, and no round has it yet.`
  },

  there: (measured: MeasuredProblem): MeasuredThere => {
    const { before, began } = firstOf(measured)?.standing.spell ?? { before: null }
    return {
      rows: measured.over.map(rowOf),
      range: before === null ? null : `${short(before.commit)}..${short(began.commit)}`,
    }
  },
} as const
