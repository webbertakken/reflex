import type { MeasurementListed, MeasurementNow, OneMeasured } from '@reflex/ledger'
import { Budget } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Commits } from './commits.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { HowNear } from './how-near.ts'
import { MeasuredAge } from './measured-age.ts'
import { MeasuredAsk } from './measured-ask.ts'
import { MeasuredKnown } from './measured-known.ts'
import { MeasuredRow, type MeasuredNear } from './measured-row.ts'
import { MeasurementTold, type MeasurementRow } from './measurement-told.ts'
import { RoundTold } from './round-told.ts'
import { RoundsLine } from './rounds-line.ts'
import { Story, type Done } from './story.ts'
import { Thing, type WholeThing } from './thing.ts'
import { say, type Part, type Wording } from './wording.ts'

/** What it was for a while, until it moved. */
export type MeasuredStep = {
  readonly since: string
  readonly is: string
  readonly isOver: boolean
}

/** One measurement: docs/specs/015-measurements/measurements.md, "One measurement". */
export type MeasurementPage = {
  readonly project: string
  readonly path: string
  /** What it is beside its budget, or null while no round counts. */
  readonly near: MeasuredNear | null
  readonly says: Wording
  readonly below: Wording
  readonly problem: WholeThing | null
  /** What comes of the first choice, where somebody has to choose. */
  readonly follows: Wording | null
  readonly steps: readonly MeasuredStep[]
  /** What can be decided about its budget or its move, or what came of that. */
  readonly ask: MeasuredAsk | null
  /** What was done to that, the last first. */
  readonly done: readonly Done[]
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

/** So many stretches stand there, for what was long ago explains nothing of today. */
const MOST_STEPS = 4

/** So many of the last rounds stand there: as many as its line has. */
const MOST_ROUNDS = 32

/** The same as the first sentence of all that is measured, for one of them. */
const saysOf = (one: OneMeasured['measurement'], isOld: boolean): Wording => {
  const { group, state, latest } = one
  if (latest === null) return say`${group} has no round that counts yet.`
  const verdict = HowNear.says(state, [one])
  const isBad =
    state === 'over' || state === 'too close' || state === 'over once' || state === 'worse'
  const how: Part | string = isBad ? { is: 'verdict', text: verdict, verdict: 'worse' } : verdict
  return say`${group} ${isOld ? 'was' : 'is'} ${how}.`
}

/** What it was in each of its last stretches, the first one first, and since when. */
const stepsOf = (
  { standing: { stretches, budget }, lately, unit }: OneMeasured['measurement'],
  clock: Clock,
): readonly MeasuredStep[] =>
  stretches
    .flatMap(({ from, middle }) =>
      lately.slice(from, from + 1).map(({ at }) => ({
        since: clock.day(at),
        is: Amount.of(middle, unit),
        isOver: budget !== null && Budget.isOver(budget, middle) === true,
      })),
    )
    .slice(-MOST_STEPS)

const isGoodIn = ({
  isMoreGood,
  standing: { budget },
}: OneMeasured['measurement']): boolean | null =>
  budget === null ? isMoreGood : 'atLeast' in budget

const meansIn = (one: OneMeasured['measurement']): readonly string[] => {
  const isMoreGood = isGoodIn(one)
  const better = isMoreGood === null ? [] : [isMoreGood ? 'More is better.' : 'Less is better.']
  return [...(one.means === null ? [] : [one.means]), ...better]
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

const isListed = (one: MeasurementNow): one is MeasurementListed => one.latest !== null

const isOldNow = ({ lately, latest }: MeasurementNow, now: number): boolean =>
  latest !== null &&
  MeasuredAge.isOld(
    { many: lately.length, since: Math.min(...lately.map(({ at }) => at)), last: latest },
    now,
  )

/** When it was measured last, or since when nobody did where that is long ago. */
const ageIn = ({ latest }: MeasurementNow, isOld: boolean, clock: Clock): readonly string[] => {
  if (latest === null) return []
  const ago = clock.ago(latest.at)
  if (!isOld) return [`Measured ${ago}.`]
  return [
    `Nobody has measured it for ${ago.replace(/ ago$/, '')}, so how it is today is not known.`,
  ]
}

const followsOf = (
  one: MeasurementNow,
  problem: WholeThing | null,
  ask: MeasuredAsk | null,
): Wording | null => {
  const { spell } = one.standing
  if (problem?.mark === 'needs a person' && spell !== null)
    return MeasuredRow.follows.repair([spell])
  return ask?.state === 'needs a person' ? MeasuredRow.follows.budget(one) : null
}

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
    const thing = problem && Thing.whole({ project, problem }, clock)
    const ask = MeasuredAsk.of(measurement, clock)
    const isOld = isOldNow(measurement, clock.now)
    return {
      project,
      path,
      near: isListed(measurement) ? MeasuredRow.near(measurement) : null,
      says: saysOf(measurement, isOld),
      below: say`${measurement.name}. ${[...meansIn(measurement), ...ageIn(measurement, isOld, clock)].join(' ')}`,
      problem: thing,
      ask,
      follows: followsOf(measurement, thing, ask),
      steps: stepsOf(measurement, clock),
      done: Story.of(one.history, clock),
      known: knownOf(one, clock),
      range: spell === null || spell.ended !== null ? null : Commits.range(spell),
      how,
      line: RoundsLine.of(measurement, last, clock),
      whole: older > 0 ? RoundsLine.of(measurement, all, clock) : null,
      rounds: last.map((round) => RoundTold.of(round, unit, clock)).toReversed(),
      more: older > 0 ? say`${Count.of(older, 'round')} came before those.` : null,
      stretches: stretchesOf(measurement, clock),
      group: {
        name: group,
        rows: beside.map((row) => MeasurementTold.row(row, lastRound, clock)),
      },
    }
  },
} as const
