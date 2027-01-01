import type {
  MeasuredProblem,
  MeasuredWhole,
  MeasurementKept,
  MeasurementListed,
  OverKept,
  ProblemInNews,
  SpellKept,
} from '@reflex/ledger'
import { Budget, type Measured } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Commits } from './commits.ts'
import { Count } from './count.ts'
import { MeasuredKnown } from './measured-known.ts'
import { RoundTold } from './round-told.ts'
import { say, type Wording } from './wording.ts'

/** A measurement of a problem, as a row. */
export type MeasuredTold = {
  readonly name: string
  /** The middle of the rounds since it began, beside what is allowed, as in `73 of 50 ms`. */
  readonly was: string
  /** The middle of those before that, as in `under 50 ms`, or null once nobody knows. */
  readonly before: string | null
  /** In how many rounds it was over, as in `20 of 22`. */
  readonly over: string
  /** The command that takes it again, or null. */
  readonly how: string | null
  /** Its address behind that of the page of all of them. */
  readonly path: string
}

/** What was measured of a problem that no error told. */
export type MeasuredThere = {
  readonly rows: readonly MeasuredTold[]
  /** Between which commits it began, as git writes it, or null when nobody knows. */
  readonly range: string | null
  readonly known: readonly Wording[]
  /** The last rounds of the one that is furthest over, the newest first. */
  readonly of: { readonly name: string; readonly rounds: readonly RoundTold[] } | null
}

/** So many of its last rounds stand there. */
const ROUNDS = 8

/** The one that was over its budget first. */
const firstOf = ({ over }: MeasuredProblem): OverKept | undefined =>
  over.toSorted(
    (one, other) => one.standing.spell.began.committed - other.standing.spell.began.committed,
  )[0]

/** The middle of the rounds in which it was over its budget the last time, or null when no number says it. */
const during = ({ standing: { timesBudget, budget } }: Pick<MeasurementKept, 'standing'>) =>
  budget === null || timesBudget === null ? null : { is: timesBudget * Budget.allowed(budget) }

/** What it takes: while it is over its budget by the rounds since then, for one round alone may be within it. */
const takes = (one: MeasurementListed): Measured =>
  (one.state === 'over' ? during(one) : null) ?? one.latest.measured

const rowOf = (one: OverKept): MeasuredTold => {
  const middle = during(one)
  const { over, of, ended } = one.standing.spell
  const before = ended === null ? one.standing.stretches.at(-2) : undefined
  return {
    name: one.name,
    was: middle === null ? 'over its budget' : Amount.beside(middle, one.standing.budget, one.unit),
    before: before === undefined ? null : Amount.of(before.middle, one.unit),
    over: `${Count.inDigits(over)} of ${Count.inDigits(of)}`,
    how: one.how,
    path: one.path,
  }
}

/** The spells that no round ended yet. */
const openOf = ({ over }: Pick<MeasuredProblem, 'over'>): readonly SpellKept[] =>
  over.map(({ standing }) => standing.spell).filter(({ ended }) => ended === null)

/** Rounds without its repair, or not known to have it, count for no proof of that. */
const provenBy = (measured: MeasuredProblem, { state }: ProblemInNews['standing']) => {
  const open = openOf(measured)
  return state === 'repaired' ? open.map((spell) => ({ ...spell, within: 0 })) : open
}

/** What its rounds tell besides: how many prove its end, whether the machine explains it, and its swing. */
const knownOf = (
  measured: MeasuredWhole,
  standing: ProblemInNews['standing'],
): readonly Wording[] => {
  const { furthest } = measured
  const open = provenBy(measured, standing)
  return [
    open.length === 0 ? null : MeasuredKnown.proof(open),
    furthest && MeasuredKnown.machine(furthest.standing, furthest.lately),
    furthest && MeasuredKnown.swing(furthest.standing),
  ].filter((one) => one !== null)
}

/** The words of a problem that rounds tell: docs/specs/015-measurements/measurements.md, "One problem". */
export const MeasuredWords = {
  during,
  takes,

  /** Whether enough rounds were within the budget before anybody said that it is repaired. */
  endedByItself: ({ standing, measured }: Pick<ProblemInNews, 'standing' | 'measured'>): boolean =>
    standing.state === 'new' && measured?.isOpen === false,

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
    return say`${many} ${Commits.within(first.standing.spell)}${measured.isOpen ? '' : back}`
  },

  open: openOf,

  /** How it goes on when nobody does anything about it. */
  leftAlone: (measured: MeasuredProblem): Wording => {
    const open = openOf(measured)
    const { needed, within } = MeasuredKnown.toProve(open)
    if (open.length === 0 || within === 0) return say`It stays over its budget.`
    const last = within === 1 ? 'last round was' : `last ${Count.inWords(within)} rounds were`
    return say`The ${last} within its budget. After ${Count.inWords(needed - within)} more in a row it closes by itself.`
  },

  /** Where its repair stands. */
  repair: (commit: string, { standing }: ProblemInNews): Wording => {
    const its = Commits.part(commit)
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

  there: (
    measured: MeasuredWhole,
    standing: ProblemInNews['standing'],
    clock: Clock,
  ): MeasuredThere => {
    const { furthest } = measured
    const spell = firstOf(measured)?.standing.spell
    return {
      rows: measured.over.map(rowOf),
      range: spell === undefined ? null : Commits.range(spell),
      known: knownOf(measured, standing),
      of: furthest && {
        name: furthest.name,
        rounds: furthest.lately
          .slice(-ROUNDS)
          .map((round) => RoundTold.of(round, furthest.unit, clock))
          .toReversed(),
      },
    }
  },
} as const
