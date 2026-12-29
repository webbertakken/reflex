import type { AllMeasured, ProblemInNews } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Commits } from './commits.ts'
import { Count } from './count.ts'
import { Handover } from './handover.ts'
import { MeasuredNews } from './measured-news.ts'
import { MeasuredShort } from './measured-short.ts'
import { MeasurementTold, type MeasurementRow } from './measurement-told.ts'
import { Thing } from './thing.ts'
import { say, type Wording } from './wording.ts'

/** What is measured in a project: docs/specs/015-measurements/measurements.md, "What is measured". */
export type MeasuredPage = {
  readonly project: string
  readonly says: Wording
  readonly below: Wording
  /** The problems of groups that are over their budget, of which those that need a person come first. */
  readonly problems: readonly Thing[]
  readonly news: readonly MeasuredNews[]
  readonly groups: readonly { readonly name: string; readonly rows: readonly MeasurementRow[] }[]
}

const BY = { workflow: ', by a workflow', hand: ', by hand' } as const

const inPercent = (speed: number): string => `${Math.round(speed * 100)}%`

const measuredLast = (
  { many, since, last, inLast }: NonNullable<AllMeasured['rounds']>,
  measurements: number,
  clock: Clock,
): Wording => {
  const by = last.by === null ? '' : BY[last.by]
  const on =
    last.speed === null ? '' : `, on a machine at ${inPercent(last.speed)} of the reference`
  const some = inLast === measurements ? '' : ` It had ${Count.inDigits(inLast)} of them.`
  const all = `${Count.of(many, 'round')} since ${clock.moment(since)}`
  return say`Measured ${clock.ago(last.at)}, at ${Commits.part(last.commit)}${by}${on}.${some} ${all}.`
}

const needsSomebody = ({ mark }: Thing): boolean => mark === 'needs a person' || mark === 'failed'

/** Those that need a person first. */
const inOrder = (
  project: string,
  problems: readonly ProblemInNews[],
  clock: Clock,
): readonly Thing[] => {
  const things = problems.map((problem) => Thing.whole({ project, problem }, clock))
  return [...things.filter(needsSomebody), ...things.filter((one) => !needsSomebody(one))]
}

export const MeasuredPage = {
  inPercent,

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

    const problems = inOrder(project, all.problems, clock)
    const needYou = problems.filter(needsSomebody).length
    const needs = needYou === 0 ? say`` : say`${Handover.needs(needYou)} `
    const told = new Set(all.problems.map(({ step }) => step))
    return {
      project,
      says: MeasuredShort.says(all.counts),
      below: say`${needs}${measuredLast(rounds, measurements.length, clock)}`,
      problems,
      // What a problem tells is not told again.
      news: MeasuredNews.of(measurements, clock).filter(
        ({ mark, of }) => mark !== 'over' || !told.has(of.group),
      ),
      groups: Array.from(
        Map.groupBy(measurements, ({ group }) => group),
        ([name, those]) => ({
          name,
          rows: those.map((one) => MeasurementTold.row(one, rounds.last.round, clock)),
        }),
      ),
    }
  },
} as const
