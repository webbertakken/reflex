import { MeasuredCounts, type AllMeasured, type MeasurementListed } from '@reflex/ledger'
import { Budget, type State } from '@reflex/measuring'
import type { Clock } from './clock.ts'
import { Commits } from './commits.ts'
import { Count } from './count.ts'
import { Handover } from './handover.ts'
import { MeasuredAsk } from './measured-ask.ts'
import { MeasuredLead } from './measured-lead.ts'
import { MeasuredNews } from './measured-news.ts'
import { MeasuredShort } from './measured-short.ts'
import { MeasurementTold, type MeasurementRow } from './measurement-told.ts'
import { RoundTold } from './round-told.ts'
import { RoundsLine } from './rounds-line.ts'
import { say, type Wording } from './wording.ts'

/** What needs nobody, with where all of it is and its line. */
export type MeasuredToLook = Omit<MeasuredNews, 'of'> & {
  readonly path: string
  readonly line: RoundsLine
  /** What can be decided about it, or what came of that. */
  readonly ask: MeasuredAsk | null
}

/** What answers one question together. */
export type MeasuredGroup = {
  readonly name: string
  /** How the one stands that is told of first. */
  readonly state: State
  /** As in `4 of 8 over` and `4 within`. */
  readonly count: string
  /** The line of the one that is nearest to its budget. */
  readonly line: RoundsLine
  readonly rows: readonly MeasurementRow[]
}

/** What is measured in a project: docs/specs/015-measurements/measurements.md, "What is measured". */
export type MeasuredPage = {
  readonly project: string
  readonly says: Wording
  readonly below: Wording
  /** The problems of groups that are over their budget, of which those that need a person come first. */
  readonly problems: readonly MeasuredLead[]
  readonly news: readonly MeasuredToLook[]
  readonly groups: readonly MeasuredGroup[]
}

const BY = { workflow: ', by a workflow', hand: ', by hand' } as const

const measuredLast = (
  { many, since, last, inLast }: NonNullable<AllMeasured['rounds']>,
  measurements: number,
  clock: Clock,
): Wording => {
  const by = last.by === null ? '' : BY[last.by]
  const on =
    last.speed === null
      ? ''
      : `, on a machine at ${RoundTold.inPercent(last.speed)} of the reference`
  const some = inLast === measurements ? '' : ` It had ${Count.inDigits(inLast)} of them.`
  const all = `${Count.of(many, 'round')} since ${clock.moment(since)}`
  return say`Measured ${clock.ago(last.at)}, at ${Commits.part(last.commit)}${by}${on}.${some} ${all}.`
}

const needsSomebody = ({ thing: { mark } }: MeasuredLead): boolean =>
  mark === 'needs a person' || mark === 'failed'

/** Those that need a person first. */
const inOrder = (project: string, all: AllMeasured, clock: Clock): readonly MeasuredLead[] => {
  const leads = all.problems.flatMap((problem) =>
    MeasuredLead.of(project, problem, all.measurements, clock),
  )
  return [...leads.filter(needsSomebody), ...leads.filter((one) => !needsSomebody(one))]
}

const STATES = ['over', 'too close', 'over once', 'worse', 'back', 'within', 'kept'] as const

/** What stands behind the name of a group, by the one that is told of first. */
const COUNTED: Partial<Record<State, string>> = {
  'too close': 'too close',
  'over once': 'over once',
}

const countIn = (those: readonly MeasurementListed[], { state }: MeasurementListed): string => {
  const what = COUNTED[state]
  if (what === undefined) return MeasuredShort.count(MeasuredCounts.of(those))
  const many = those.filter((one) => one.state === state).length
  return `${Count.inDigits(many)} of ${Count.inDigits(those.length)} ${what}`
}

/** How near it is to its budget by its last stretch, or beyond it from 1 on. */
const nearness = ({ standing: { budget, stretches } }: MeasurementListed): number =>
  budget === null
    ? 0
    : Math.max(...stretches.slice(-1).map(({ middle }) => Budget.share(budget, middle)))

const groupOf = (
  name: string,
  those: readonly MeasurementListed[],
  lastRound: number,
  clock: Clock,
): readonly MeasuredGroup[] =>
  those
    .toSorted(
      (one, other) =>
        STATES.indexOf(one.state) - STATES.indexOf(other.state) || nearness(other) - nearness(one),
    )
    .slice(0, 1)
    .map((first) => ({
      name,
      state: first.state,
      count: countIn(those, first),
      line: RoundsLine.of(first, first.lately, clock),
      rows: those.map((one) => MeasurementTold.row(one, lastRound, clock)),
    }))

export const MeasuredPage = {
  of: (project: string, all: AllMeasured, clock: Clock): MeasuredPage => {
    const { measurements, rounds } = all
    if (rounds === null || measurements.length === 0) {
      return {
        project,
        says: say`Nothing is measured here.`,
        below: say`The first round comes with ${{ is: 'version', text: `reflex measured ${project} round.json` }}.`,
        problems: [],
        news: [],
        groups: [],
      }
    }

    const problems = inOrder(project, all, clock)
    const asks = measurements.map((one) => MeasuredAsk.of(one, clock))
    const needYou =
      problems.filter(needsSomebody).length +
      asks.filter((one) => one?.state === 'needs a person').length
    const needs = needYou === 0 ? say`` : say`${Handover.needs(needYou)} `
    const told = new Set(all.problems.map(({ step }) => step))
    return {
      project,
      says: MeasuredShort.says(all.counts),
      below: say`${needs}${measuredLast(rounds, measurements.length, clock)}`,
      problems,
      // What a problem tells is not told again.
      news: MeasuredNews.of(measurements, clock)
        .filter(({ mark, of }) => mark !== 'over' || !told.has(of.group))
        .map(({ of, ...news }) => ({
          ...news,
          path: of.path,
          line: RoundsLine.of(of, of.lately, clock),
          ask: MeasuredAsk.of(of, clock),
        })),
      groups: [...Map.groupBy(measurements, ({ group }) => group)].flatMap(([name, those]) =>
        groupOf(name, those, rounds.last.round, clock),
      ),
    }
  },
} as const
