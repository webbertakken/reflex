import type { Did, ProblemWhole } from '@reflex/ledger'
import type { InVersion } from '@reflex/problems'
import { Chart } from './chart.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { listed } from './handover.ts'
import { Harm } from './harm.ts'
import { HowItStopped } from './how-it-stopped.ts'
import { InRuns } from './in-runs.ts'
import { inWhole } from './in-whole.ts'
import { MeasuredWords, type MeasuredThere } from './measured-words.ts'
import { NoteTold } from './note-told.ts'
import { Pressing } from './pressing.ts'
import { ProblemName } from './problem-name.ts'
import { Quiet } from './quiet.ts'
import { ReportTold } from './report-told.ts'
import { Stages } from './stages.ts'
import { State } from './state.ts'
import { Story, type Done } from './story.ts'
import { Thing, type WholeThing } from './thing.ts'
import { Trend } from './trend.ts'
import { say, type Wording } from './wording.ts'

const HOUR = 3_600_000

/** So many of the versions that spoke since the first error stand on the page. */
const MOST_VERSIONS = 12

/** So many of the pages of a site on which its errors came stand there. */
const MOST_PAGES = 10

const PLACES = {
  machine: 'On a machine',
  browser: 'In a browser',
  server: 'On a server',
} as const

const whereOf = ({
  place,
  step,
  called,
}: Pick<ProblemWhole['problem'], 'place' | 'step' | 'called'>): Wording =>
  place === 'measured'
    ? say`Its makers measured it, in the group "${step}".`
    : say`${PLACES[place]}, ${called === null ? 'in' : `${ProblemName.where({ place, step, called })},`} the step ${{ is: 'version', text: step }}.`

/** An hour in which something came, or was missed. */
export type HourTold = { readonly at: string; readonly says: Wording }

export type VersionTold = {
  readonly name: string
  readonly cameOut: string
  readonly runs: string
  readonly errors: string
  readonly share: number
  /** Whether its repair came out with it. */
  readonly hasRepair: boolean
}

export type PlatformTold = {
  readonly platform: string
  readonly version: string | null
  readonly errors: string
  readonly share: number
}

/** Which part of all errors came there, from 0 to 1. */
const shareOf = (errors: number, all: number): number => errors / Math.max(all, 1)

/** All that is known of one problem: docs/specs/004-interface-design/pages.md, "The page of a problem". */
export type ProblemPage = {
  readonly thing: WholeThing
  readonly state: State
  /** The same as a word. What needs nobody now says that it can wait. */
  readonly word: string
  /** Whether it needs a person now, by the rule of the first page. */
  readonly presses: boolean
  /** What somebody could not do, and how often. Null where nobody said so. */
  readonly felt: Wording | null
  /** Why its repair proves less than it seems to, or null. */
  readonly doubt: Wording | null
  /** What was measured, where no error told it; else null. */
  readonly measured: MeasuredThere | null
  readonly trend: Trend
  /** Null when no run was counted. */
  readonly inRuns: InRuns | null
  readonly place: ProblemWhole['problem']['place']
  /** Where it goes wrong, by the word of the code. */
  readonly where: Wording
  readonly hours: readonly HourTold[]
  /** From the go to the proof, or null where nobody is asked to repair it. */
  readonly stages: Stages | null
  /** How its errors stopped though nobody repaired it, or null where that is not so. */
  readonly stopped: Stages | null
  readonly done: readonly Done[]
  /** Who wrote about it. */
  readonly wrote: readonly ReturnType<typeof ReportTold.alike>[]
  /** What was written about it in the daybook. */
  readonly notes: readonly NoteTold[]
  /** Whether anything was done that neither the count nor the way of the repair tells. */
  readonly hasMoreDone: boolean
  readonly whys: readonly Thing[]
  /** The version that its agent named, whether that told anything yet or not. Else null. */
  readonly repairedIn: string | null
  /** The newest first. */
  readonly versions: readonly VersionTold[]
  /** How many of all versions had it, those that are not told as well. */
  readonly inVersions: { readonly having: number; readonly all: number }
  /** How many versions there are besides, and what came in them, or null when these are all. */
  readonly moreVersions: Wording | null
  readonly platforms: readonly PlatformTold[]
  /** The same in a sentence, where all errors came on each of them. Else null. */
  readonly onAll: Wording | null
  /** Where in the makers' own code it arose. */
  readonly spots: readonly {
    readonly name: string
    readonly version: string
    readonly errors: string
  }[]
  /** The pages of a site on which its errors came. */
  readonly pages: readonly { readonly name: string; readonly errors: string }[]
  /** How many pages had errors besides, or null when these are all. */
  readonly morePages: Wording | null
  /** Its log lines, where such are kept: how many there are of each fault that says the same. */
  readonly written: readonly { readonly says: string; readonly to: string }[]
}

const hoursOf = (problem: ProblemWhole['problem'], clock: Clock): HourTold[] => {
  const { from, came, missed } = Chart.of(problem, clock) ?? problem.hours
  const wholes = inWhole(missed)
  return came.flatMap((errors, nth) => {
    const about = Number(wholes[nth])
    if (errors + about === 0) return []

    const were = about === 1 ? 'was' : 'were'
    const expected = say`about ${Count.inDigits(about)} ${were} expected and did not come`
    const says =
      about === 0
        ? say`${Count.of(errors, 'error')}`
        : say`${errors === 0 ? '' : `${Count.of(errors, 'error')}, and `}${expected}`
    return [{ at: clock.time(from + nth * HOUR), says }]
  })
}

/** Where a problem asks something of a person. */
const ASKS: ReadonlySet<State> = new Set(['new', 'asking', 'back'])

const stateIn = (
  problem: ProblemWhole['problem'],
): Pick<ProblemPage, 'state' | 'word' | 'presses'> => {
  const state = State.of(problem)
  const presses = ASKS.has(state) && Pressing.problem(problem)
  return { state, presses, word: state === 'new' && !presses ? 'Can wait' : State.word(state) }
}

/** What the way of a repair tells, each once. */
const ON_THE_WAY: ReadonlySet<Did['does']> = new Set(['put', 'take', 'done', 'prove', 'fail'])

/** What the repair that stands says was wrong is told on its way, so it is not told here again. */
const storyOf = ({ problem: { task }, history }: ProblemWhole, clock: Clock): readonly Done[] => {
  const found = task?.state === 'repaired' ? task.found?.trim() : undefined
  return Story.of(history, clock).map(({ said, ...one }) =>
    said === undefined || said === found ? one : { ...one, said },
  )
}

const isMoreDone = ({ history }: ProblemWhole, stages: Stages | null): boolean => {
  const kinds = history.map(({ did }) => did.does)
  const isOnce = new Set(kinds).size === kinds.length && kinds.every((does) => ON_THE_WAY.has(does))
  return kinds.length > 0 && (stages === null || !isOnce)
}

const onAllOf = ({ ranOn, errors: all }: ProblemWhole['problem']): Wording | null => {
  if (ranOn.length === 0 || ranOn.some(({ errors }) => errors !== all)) return null
  const names = ranOn.map(({ platform, version }) => [platform, version].filter(Boolean).join(' '))
  const each = names.map((name) => say`${name}`)
  const [one, other] = names
  const on = names.length === 2 ? say`${String(one)} and ${String(other)}` : listed(each)
  return all === 1 ? say`It came on ${on}.` : say`All of them came on ${on}.`
}

const havingIn = (versions: readonly InVersion[]): number =>
  versions.filter(({ errors }) => errors > 0).length

/** The versions for which there is no room, and how many of the errors came in them. */
const moreVersionsOf = (older: readonly InVersion[]): Wording | null => {
  if (older.length === 0) return null
  const errors = older.reduce((sum, one) => sum + one.errors, 0)
  const having = havingIn(older)
  const came = Count.of(errors, 'error')
  const within =
    errors === 0 || older.length === 1
      ? `, with ${errors === 0 ? 'no error' : came}`
      : `. ${came} came in ${having} of them`
  return say`${Count.of(older.length, 'version')} came out before those${within}.`
}

const versionIn = (
  { version, runs, errors }: InVersion,
  { errors: all, task }: ProblemWhole['problem'],
  clock: Clock,
): VersionTold => ({
  name: version.name,
  cameOut: clock.moment(version.cameOut),
  // An error comes in a run, so one that has errors ran: nobody told of it.
  runs: runs === 0 && errors > 0 ? 'not told' : Count.inDigits(runs),
  errors: Count.inDigits(errors),
  share: shareOf(errors, all),
  hasRepair: task?.state === 'repaired' && task.version === version.name,
})

export const ProblemPage = {
  of: (project: string, whole: ProblemWhole, clock: Clock): ProblemPage => {
    const { problem, whys, users, written } = whole
    const { place, versions, ranOn, spots, pages, first, measured } = problem
    const newest = versions.toReversed()
    const morePages = pages.length - MOST_PAGES
    const stages = Stages.of(whole, clock)
    const onPlatforms = ranOn.reduce((all, { errors }) => all + errors, 0)
    return {
      thing: Thing.whole({ project, problem }, clock),
      written: written.map(({ number, all, last }) => ({
        says: `${Count.of(all, 'line')}, the last ${clock.ago(last)}`,
        to: `/${project}/errors/${number}`,
      })),
      wrote: whole.wrote.map(ReportTold.alike),
      notes: whole.notes.map((note) => NoteTold.of(project, note, clock)),
      ...stateIn(problem),
      felt: Harm.felt(problem),
      doubt: Quiet.doubt(problem, clock.now),
      measured: measured && MeasuredWords.there(measured, problem.standing, clock),
      trend: Trend.of(problem, clock),
      inRuns: InRuns.of(problem),
      place,
      where: whereOf(problem),
      hours: hoursOf(problem, clock),
      stages,
      stopped: HowItStopped.of(problem, clock, whole.changesAt),
      repairedIn: problem.task?.state === 'repaired' ? problem.task.version : null,
      hasMoreDone: measured !== null || isMoreDone(whole, stages),
      done: [...storyOf(whole, clock), Story.began(first, measured !== null, clock)],
      whys: whys.map((why) => Thing.ofWhy({ project, users, why }, clock)),
      versions: newest.slice(0, MOST_VERSIONS).map((one) => versionIn(one, problem, clock)),
      inVersions: { having: havingIn(versions), all: versions.length },
      moreVersions: moreVersionsOf(newest.slice(MOST_VERSIONS)),
      onAll: onAllOf(problem),
      platforms: ranOn.map(({ platform, version, errors }) => ({
        platform,
        version,
        errors: Count.inDigits(errors),
        share: shareOf(errors, onPlatforms),
      })),
      spots: spots.map(({ file, line, version, errors }) => ({
        name: `${file}:${line}`,
        version,
        errors: Count.inDigits(errors),
      })),
      pages: pages
        .slice(0, MOST_PAGES)
        .map(({ page, errors }) => ({ name: page, errors: Count.inDigits(errors) })),
      morePages: morePages > 0 ? say`${Count.of(morePages, 'more page')} had errors.` : null,
    }
  },
} as const
