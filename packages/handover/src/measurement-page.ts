import type { InRoundKept, OneMeasured } from '@reflex/ledger'
import { Budget, type State } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Commits } from './commits.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { MeasuredKnown } from './measured-known.ts'
import { MeasuredPage } from './measured-page.ts'
import { MeasurementTold, type MeasurementRow } from './measurement-told.ts'
import { RoundsLine } from './rounds-line.ts'
import { Thing, type WholeThing } from './thing.ts'
import { say, type Part, type Wording } from './wording.ts'

/** A round of one measurement, as a row. */
export type RoundTold = {
  readonly at: string
  readonly commit: string
  readonly is: string
  readonly isOver: boolean
  /** Whether it counts, which one of a commit that is not on the main branch does not. */
  readonly isPushed: boolean
  /** How fast its machine was beside the reference, or null when nobody knows. */
  readonly machine: string | null
  readonly link: string | null
}

/** One measurement: docs/specs/015-measurements/measurements.md, "One measurement". */
export type MeasurementPage = {
  readonly project: string
  readonly path: string
  readonly state: State
  /** The same in words. */
  readonly stands: string
  readonly says: Wording
  readonly below: Wording
  readonly problem: WholeThing | null
  readonly known: readonly Wording[]
  /** Between which commits it began, as git writes it, or null when nobody asks. */
  readonly range: string | null
  readonly how: string | null
  /** The line of its last rounds, which are those below. */
  readonly line: RoundsLine
  /** That of all since the first one, where there are more. */
  readonly whole: RoundsLine | null
  /** The last rounds, the newest first. */
  readonly rounds: readonly RoundTold[]
  /** How many more there are, or null when these are all. */
  readonly more: Wording | null
  /** What it was between its moves, the last one first. */
  readonly stretches: readonly Wording[]
  readonly group: { readonly name: string; readonly rows: readonly MeasurementRow[] }
}

/** So many of the last rounds stand there: as many as its line has. */
const MOST_ROUNDS = 32

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const stateIn = ({ state, standing, latest, unit }: OneMeasured['measurement']): Wording => {
  const { budget, isOverNow } = standing
  if (latest === null) return say`none of its rounds counts yet`

  const is = Amount.of(latest.measured, unit)
  if (budget === null) return say`${is}${state === 'worse' ? ', worse than before' : ''}`
  const its = `its budget of ${Amount.allowed(budget, unit)}`
  if (state === 'over') {
    return isOverNow
      ? say`${is}, ${worse('over its budget')} of ${Amount.allowed(budget, unit)}`
      : say`${is} in the last round, and ${worse('over its budget')} of ${Amount.allowed(budget, unit)} before that`
  }
  if (state === 'too close') return say`${is}, too close to ${its} to tell`
  if (state === 'over once') return say`${is}, over ${its} for once`
  if (state === 'worse') return say`${is}, worse, within ${its}`
  return say`${is}, ${state === 'back' ? 'back ' : ''}within ${its}`
}

const isGoodIn = ({
  isMoreGood,
  standing: { budget },
}: OneMeasured['measurement']): boolean | null =>
  budget === null ? isMoreGood : 'atLeast' in budget

const meansIn = (one: OneMeasured['measurement']): Wording => {
  const isMoreGood = isGoodIn(one)
  const better = isMoreGood === null ? [] : [isMoreGood ? 'More is better.' : 'Less is better.']
  return say`${[...(one.means === null ? [] : [one.means]), ...better].join(' ')}`
}

const changedBudget = (
  { lately, unit }: OneMeasured['measurement'],
  clock: Clock,
): Wording | null => {
  const now = lately.at(-1)?.budget ?? null
  const last = lately.findLast(({ budget }) => !Budget.isSame(budget, now))
  const since = lately[last === undefined ? -1 : lately.indexOf(last) + 1]
  if (last === undefined || since === undefined) return null
  const was =
    last.budget === null
      ? 'It had no budget'
      : `Its budget was ${Amount.allowed(last.budget, unit)}`
  return say`${was} before ${clock.moment(since.at)}.`
}

const knownOf = ({ measurement }: OneMeasured, clock: Clock): readonly Wording[] => {
  const { standing, state, lately, unit } = measurement
  const { over, of, wouldHold, budget } = standing
  const isAsked = state === 'over' || state === 'too close' || state === 'over once'
  return [
    ...(standing.spell === null ? [] : MeasuredKnown.over(standing.spell, clock)),
    ...(state === 'too close'
      ? [say`It was over in ${Count.inDigits(over)} of the last ${Count.of(of, 'round')}.`]
      : []),
    ...(wouldHold === null || budget === null
      ? []
      : [say`${capital(Amount.allowed(wouldHold, unit))} would hold 19 of 20 rounds.`]),
    isAsked ? MeasuredKnown.machine(standing, lately) : null,
    MeasuredKnown.swing(standing),
    changedBudget(measurement, clock),
  ].filter((one) => one !== null)
}

const stretchesOf = (
  { standing: { stretches }, lately, unit }: OneMeasured['measurement'],
  clock: Clock,
): readonly Wording[] =>
  stretches
    .flatMap((stretch, nth) =>
      lately.slice(stretch.from, stretch.from + 1).map((first) => ({ ...stretch, first, nth })),
    )
    .map(({ from, to, middle, first, nth }) => {
      const before = lately[from - 1]
      const many = Count.of(to - from + 1, 'round')
      const its = say`Since ${clock.moment(first.at)}: ${Amount.of(middle, unit)}, the middle of ${many}.`
      if (nth === 0 || before === undefined) return its
      const range = Commits.range({ before, began: first })
      return range === null
        ? say`${its} No commit moved it: the round before was of the same.`
        : say`${its} It moved within ${{ is: 'version', text: range }}.`
    })
    .toReversed()

const roundIn = (
  { at, commit, measured, budget, isPushed, speed, link }: InRoundKept,
  unit: string | null,
  clock: Clock,
): RoundTold => ({
  at: clock.moment(at),
  commit: Commits.short(commit),
  is: Amount.of(measured, unit),
  isOver: budget !== null && Budget.isOver(budget, measured) === true,
  isPushed,
  machine: speed === null ? null : MeasuredPage.inPercent(speed),
  link,
})

export const MeasurementPage = {
  of: (project: string, one: OneMeasured, clock: Clock): MeasurementPage => {
    const { measurement, apart, beside, problem } = one
    const { group, path, how, lately, latest, unit, standing } = measurement
    const { spell } = standing
    const all = [...lately, ...apart].toSorted(
      (round, other) => round.committed - other.committed || round.at - other.at,
    )
    const last = all.slice(-MOST_ROUNDS)
    const lastRound = latest?.round ?? null
    const older = one.rounds - MOST_ROUNDS
    return {
      project,
      path,
      state: measurement.state,
      stands: MeasurementTold.stands(measurement),
      says: say`${MeasurementTold.nameOf(measurement)}: ${stateIn(measurement)}.`,
      below: meansIn(measurement),
      problem: problem && Thing.whole({ project, problem }, clock),
      known: knownOf(one, clock),
      range: spell === null || spell.ended !== null ? null : Commits.range(spell),
      how,
      line: RoundsLine.of(measurement, last, clock),
      whole: older > 0 ? RoundsLine.of(measurement, all, clock) : null,
      rounds: last.map((round) => roundIn(round, unit, clock)).toReversed(),
      more: older > 0 ? say`${Count.of(older, 'round')} came before those.` : null,
      stretches: stretchesOf(measurement, clock),
      group: {
        name: group,
        rows: beside.map((row) => MeasurementTold.row(row, lastRound, clock)),
      },
    }
  },
} as const
