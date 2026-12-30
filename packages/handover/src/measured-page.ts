import type { AllMeasured, MeasurementListed } from '@reflex/ledger'
import { Budget, type State } from '@reflex/measuring'
import { Begins, type Awaits } from './begins.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { HowNear } from './how-near.ts'
import { MeasuredAge } from './measured-age.ts'
import { MeasuredAsk } from './measured-ask.ts'
import { MeasuredRow } from './measured-row.ts'
import { MeasuredTurned } from './measured-turned.ts'
import { MeasurementTold, type MeasurementRow } from './measurement-told.ts'
import { OnRuler } from './on-ruler.ts'
import { RoundTold } from './round-told.ts'
import { say, type Part, type Wording } from './wording.ts'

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
  /** The one that is nearest to its budget, or null where none says how near. */
  readonly nearest: Wording | null
  /** Where each stands that told a number. */
  readonly places: readonly number[]
  readonly names: readonly string[]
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

const STATES = ['over', 'too close', 'over once', 'worse', 'back', 'within', 'kept'] as const

const isLoud = ({ state }: MeasurementListed): boolean => STATES.indexOf(state) < 4

/** How near it is to its budget by its last stretch, or beyond it from 1 on. */
const nearness = ({ standing: { budget, stretches } }: MeasurementListed): number =>
  budget === null
    ? 0
    : Math.max(...stretches.slice(-1).map(({ middle }) => Budget.share(budget, middle)))

const worstFirst = (those: readonly MeasurementListed[]): readonly MeasurementListed[] =>
  those.toSorted(
    (one, other) =>
      STATES.indexOf(one.state) - STATES.indexOf(other.state) || nearness(other) - nearness(one),
  )

const isOrAre = (count: number): string => (count === 1 ? 'is' : 'are')

const groupOf = (
  name: string,
  those: readonly MeasurementListed[],
  lastRound: number,
  clock: Clock,
): readonly MeasuredGroup[] =>
  worstFirst(those)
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
  const loud = worstFirst(
    measurements.filter((one) => isLoud(one) && !(one.state === 'over' && told.has(one.group))),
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

/** The groups of which nothing has a word to say. */
const wellOf = (
  { measurements }: AllMeasured,
  isOld: boolean,
  clock: Clock,
): MeasuredWell | null => {
  const groups = [...Map.groupBy(measurements, ({ group }) => group)].filter(
    ([, those]) => !those.some(isLoud),
  )
  const all = groups.flatMap(([, those]) => those)
  if (all.length === 0) return null

  const judged = all.filter(({ standing }) => standing.budget !== null)
  const state = judged.length === 0 ? 'kept' : 'within'
  const places = judged.flatMap((one) => {
    const ruler = OnRuler.of(one.latest.measured, one.standing.budget, [])
    return ruler === null || ruler.isBound ? [] : [{ one, is: ruler.is }]
  })
  const [nearest] = places.toSorted((one, other) => other.is - one.is)
  const many = groups.length
  const when = isOld ? (many === 1 ? 'was' : 'were') : isOrAre(many)
  return {
    says: `${capital(Count.inWords(many))} ${when} ${HowNear.says(state, all)}`,
    nearest:
      nearest === undefined
        ? null
        : say`${MeasurementTold.nameOf(nearest.one)} is nearest to its budget: ${MeasurementTold.row(nearest.one, null, clock).is}.`,
    places: places.map(({ is }) => is),
    names: groups.map(([name]) => name),
  }
}

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const headlineOf = (
  { measurements, rounds }: AllMeasured,
  [first]: readonly MeasuredRow[],
  isOld: boolean,
  clock: Clock,
): Wording => {
  if (isOld && rounds !== null) {
    const ago = clock.ago(rounds.last.at).replace(/ ago$/, '')
    return say`Nobody has measured ${worse(`for ${ago}`)}.`
  }
  if (first !== undefined) return say`${first.name} is ${worse(first.verdict)}.`
  return measurements.every(({ standing }) => standing.budget === null)
    ? say`Nothing here has a budget yet.`
    : say`Everything is ${HowNear.says('within', measurements)}.`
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
        below: say`How large or how fast it is stands here beside its budget, from the first round on.`,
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
    const well = wellOf(all, isOld, clock)
    return {
      project,
      awaits: null,
      says: headlineOf(all, rows, isOld, clock),
      below: belowOf(rows, rounds, isOld, measurements, clock),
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
