import type { AllMeasured, MeasurementListed } from '@reflex/ledger'
import type { State } from '@reflex/measuring'
import { Begins, type Awaits } from './begins.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { HowNear } from './how-near.ts'
import { LoudFirst } from './loud-first.ts'
import { MeasuredAge } from './measured-age.ts'
import { MeasuredAsk } from './measured-ask.ts'
import { MeasuredRow } from './measured-row.ts'
import { MeasuredShort } from './measured-short.ts'
import { MeasuredTurned } from './measured-turned.ts'
import { MeasurementTold, type MeasurementRow } from './measurement-told.ts'
import { RoundTold } from './round-told.ts'
import { say, type Wording } from './wording.ts'

/** What answers one question together. */
export type MeasuredGroup = {
  readonly name: string
  /** How the one stands that is told of first. */
  readonly state: State
  readonly verdict: string
  readonly rows: readonly MeasurementRow[]
}

/** What needs no word of its own, told together. */
export type MeasuredWell = {
  readonly says: string
  /** What is measured there, each by the one that is nearest to its budget, and the nearest first. */
  readonly rows: readonly MeasurementRow[]
  /** How many more there are, or null when these are all. */
  readonly more: string | null
}

/** What is measured in a project: docs/specs/015-measurements/measurements.md, "What is measured". */
export type MeasuredPage = {
  readonly project: string
  /** What an agent sees to while nothing is measured, or null once something is. */
  readonly awaits: Awaits | null
  readonly says: Wording
  readonly below: Wording
  /** Whether the last round is too old to say how it is today. */
  readonly isOld: boolean
  readonly rows: readonly MeasuredRow[]
  readonly well: MeasuredWell | null
  readonly turned: readonly MeasuredTurned[]
  readonly groups: readonly MeasuredGroup[]
  /** How it was measured, for whoever makes the product. */
  readonly how: Wording | null
  /** The commands that measure it again. */
  readonly again: readonly string[]
}

const isOrAre = (count: number): string => (count === 1 ? 'is' : 'are')

const groupOf = (
  name: string,
  those: readonly MeasurementListed[],
  lastRound: number,
  clock: Clock,
): readonly MeasuredGroup[] =>
  LoudFirst.of(those)
    .slice(0, 1)
    .map((first) => ({
      name,
      state: first.state,
      verdict: HowNear.says(first.state, [first]),
      rows: those.map((one) => MeasurementTold.row(one, lastRound, clock)),
    }))

/** What no problem tells of: each that somebody has to decide about, and the others of a group together. */
const rowsBesides = (
  { measurements, problems }: AllMeasured,
  clock: Clock,
): readonly MeasuredRow[] => {
  const told = new Set(problems.map(({ step }) => step))
  const loud = LoudFirst.of(
    measurements.filter(
      (one) => LoudFirst.is(one) && !(one.state === 'over' && told.has(one.group)),
    ),
  )
  const alike = Map.groupBy(loud, (one) => {
    const ask = MeasuredAsk.of(one, clock)
    const isTogether = ask === null || ask.state === 'can be asked'
    return isTogether ? JSON.stringify([one.group, one.state]) : one.path
  })
  return [...alike.values()].flatMap((those) =>
    those.slice(0, 1).map((first) =>
      MeasuredRow.ofThose(
        first,
        {
          many: those.length,
          inGroup: measurements.filter(({ group }) => group === first.group).length,
        },
        clock,
      ),
    ),
  )
}

/** So many of what is well stand open. */
const MOST_WELL = 8

/** What only says that it is less than something is near to nothing. */
const nearness = ({ ruler }: MeasurementRow): number =>
  ruler === null || ruler.isBound ? 0 : ruler.is

const byNearness = (one: MeasurementRow, other: MeasurementRow): number =>
  nearness(other) - nearness(one)

/** The groups of which nothing has a word to say. */
const wellOf = (
  measurements: readonly MeasurementListed[],
  { lastRound, isOld }: { readonly lastRound: number; readonly isOld: boolean },
  clock: Clock,
): MeasuredWell | null => {
  const groups = [...Map.groupBy(measurements, ({ group }) => group)].filter(
    ([, those]) => !those.some(LoudFirst.is),
  )
  const all = groups.flatMap(([, those]) => those)
  if (all.length === 0) return null

  const state = all.some(({ standing }) => standing.budget !== null) ? 'within' : 'kept'
  const rows = groups
    .flatMap(([name, those]) =>
      those
        .map((one) => MeasurementTold.row(one, lastRound, clock))
        .toSorted(byNearness)
        .slice(0, 1)
        .map((row) => ({ ...row, name })),
    )
    .toSorted(byNearness)
  const many = groups.length
  const more = many - MOST_WELL
  const when = isOld ? (many === 1 ? 'was' : 'were') : isOrAre(many)
  return {
    says: `${capital(Count.inWords(many))} ${when} ${HowNear.says(state, all)}`,
    rows: rows.slice(0, MOST_WELL),
    more: more > 0 ? `and ${Count.inDigits(more)} more` : null,
  }
}

/** What else is as bad as the first, and what is so now and then. */
const othersIn = (rows: readonly MeasuredRow[]): readonly string[] =>
  (['over', 'too close'] as const).flatMap((state) => {
    const others = rows.slice(1).filter((row) => row.state === state)
    const [other] = others
    if (other === undefined) return []
    const asWell = rows[0]?.state === state ? ' as well' : ''
    return others.length === 1
      ? [`${other.name} is ${other.verdict}${asWell}.`]
      : [`${capital(Count.inWords(others.length))} more are ${other.verdict}${asWell}.`]
  })

/** What the headline is about comes first in what stands below it, whatever has to be decided. */
const headFirst = (
  rows: readonly MeasuredRow[],
  measurements: readonly MeasurementListed[],
): readonly MeasuredRow[] => {
  const [worst] = LoudFirst.of(measurements)
  return rows.toSorted(
    (one, other) => Number(other.name === worst?.group) - Number(one.name === worst?.group),
  )
}

const belowOf = (
  rows: readonly MeasuredRow[],
  rounds: NonNullable<AllMeasured['rounds']>,
  isOld: boolean,
  measurements: readonly MeasurementListed[],
  clock: Clock,
): Wording => {
  const [first] = rows
  if (isOld) {
    const then =
      first === undefined
        ? `Everything was ${HowNear.says('within', measurements)}`
        : `${first.name} was ${first.verdict}`
    return say`How it is today is not known. ${then} then.`
  }
  const lead = first?.times ? [`It takes ${first.times}.`] : []
  const words = [...lead, ...othersIn(rows), `Measured ${clock.ago(rounds.last.at)}.`]
  return say`${words.join(' ')}`
}

const BY = { workflow: ' by a workflow', hand: ' by hand' } as const

const howOf = (
  { many, since, last, inLast }: NonNullable<AllMeasured['rounds']>,
  measurements: number,
  clock: Clock,
): Wording => {
  const by = last.by === null ? '' : BY[last.by]
  const on =
    last.speed === null
      ? ''
      : ` Its machine was at ${RoundTold.inPercent(last.speed)} of the speed of the one that the budgets were set on.`
  const some =
    inLast === measurements
      ? ''
      : ` The last round had ${Count.inDigits(inLast)} of the ${Count.inDigits(measurements)}.`
  return say`${Count.of(many, 'round')} since ${clock.moment(since)}, the last one${by}, ${clock.moment(last.at)}.${some}${on}`
}

export const MeasuredPage = {
  of: (project: string, all: AllMeasured, clock: Clock): MeasuredPage => {
    const { measurements, rounds } = all
    if (rounds === null || measurements.length === 0) {
      return {
        project,
        awaits: Begins.measurements(project),
        says: say`Nothing is measured in ${{ is: 'name', text: project }} yet.`,
        below: say`That is fine, for it is up to you. How large or how fast it is would stand here, beside the most that you allow.`,
        isOld: false,
        rows: [],
        well: null,
        turned: [],
        groups: [],
        how: null,
        again: [],
      }
    }

    const isOld = MeasuredAge.isOld(rounds, clock.now)
    const rows = MeasuredRow.inOrder([
      ...all.problems.flatMap((problem) =>
        MeasuredRow.ofProblem(project, problem, measurements, clock),
      ),
      ...rowsBesides(all, clock),
    ])
    const well = wellOf(measurements, { lastRound: rounds.last.round, isOld }, clock)
    return {
      project,
      awaits: null,
      says: MeasuredShort.headline({ each: measurements, rounds }, clock),
      below: belowOf(headFirst(rows, measurements), rounds, isOld, measurements, clock),
      isOld,
      rows,
      well,
      turned: MeasuredTurned.of(measurements, clock),
      groups: [...Map.groupBy(measurements, ({ group }) => group)].flatMap(([name, those]) =>
        groupOf(name, those, rounds.last.round, clock),
      ),
      how: howOf(rounds, measurements.length, clock),
      again: [...new Set(measurements.flatMap(({ how }) => how ?? []))],
    }
  },
} as const
