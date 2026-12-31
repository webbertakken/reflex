import { FactAt, type Queue, type QueuedRepair, type WhyInNews } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import { BadAsk } from './bad-ask.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, Handover } from './handover.ts'
import { ReportText } from './report-text.ts'
import type { Thing } from './thing.ts'
import { Why } from './why.ts'
import { say, type Wording } from './wording.ts'

/** What a project has on its queue, or null when it does not answer. */
export type QueueOf = { readonly project: string; readonly queue: Queue | null }

/** A task by its address, and whether the last agent that had it could not go on. */
type ToTake = {
  readonly task: string
  readonly asks: Task['asks']
  readonly isGivenBack: boolean
}

type PartOfQueue = { readonly tasks: readonly Thing[]; readonly more: Wording | null }

/** What is open on the queue, for an agent: docs/specs/008-tasks/tasks.md, "The way in for agents". */
export type QueuePage = {
  readonly says: Wording
  readonly free: PartOfQueue
  /** All that can be taken, for a program. */
  readonly toTake: readonly ToTake[]
  readonly inHand: PartOfQueue
  readonly silent: readonly Wording[]
}

/** How many tasks of each part are named. */
const MOST = 20

type OnQueue = { readonly task: Task; readonly thing: Thing }

const howItStands = (task: Task, clock: Clock) =>
  ({
    mark: task.state === 'waiting' ? 'waiting' : 'in hand',
    stands: Handover.inHand(task, clock),
    ...(task.state === 'in hand' ? { agent: task.agent } : {}),
  }) as const

const costOf = ({ rate }: QueuedRepair): number => rate.errors / rate.during

const repairsIn = (told: readonly QueueOf[], clock: Clock): readonly OnQueue[] =>
  told
    .flatMap(({ project, queue }) => (queue?.repairs ?? []).map((repair) => ({ project, repair })))
    .toSorted((one, other) => costOf(other.repair) - costOf(one.repair))
    .map(({ project, repair }) => ({
      task: repair.task,
      thing: {
        project,
        number: repair.number,
        says: Handover.heading(repair),
        ...howItStands(repair.task, clock),
      },
    }))

/** The first one first, for each has somebody who waits for a word. */
const reportsIn = (told: readonly QueueOf[], clock: Clock): readonly OnQueue[] =>
  told
    .flatMap(({ project, queue }) => (queue?.reports ?? []).map((report) => ({ project, report })))
    .toSorted((one, other) => one.report.at - other.report.at)
    .map(({ project, report }) => ({
      task: report.task,
      thing: {
        project,
        fact: `reports/${report.number}`,
        says: ReportText.heading(report),
        ...howItStands(report.task, clock),
      },
    }))

const isOf = (one: WhyInNews, other: WhyInNews): boolean =>
  FactAt.address(one.fact) === FactAt.address(other.fact)

const whyOnQueue = (
  project: string,
  { users, bad }: Queue,
  why: WhyInNews,
  clock: Clock,
): OnQueue => {
  const about = Why.about(why, clock)
  const its = bad?.felt.find(({ asked }) => asked !== null && isOf(asked, why))
  return {
    task: why.task,
    thing: {
      project,
      fact: FactAt.address(why.fact),
      says: Why.asks(why, users, clock),
      ...(about && { about }),
      ...(its && bad && { harm: BadAsk.harm(its, bad.vital.counts) }),
      ...howItStands(why.task, clock),
    },
  }
}

const whysIn = (told: readonly QueueOf[], clock: Clock): readonly OnQueue[] =>
  told.flatMap(({ project, queue }) =>
    queue === null ? [] : queue.whys.map((why) => whyOnQueue(project, queue, why, clock)),
  )

const toTake = ({ task, thing }: OnQueue): ToTake => ({
  task: `${thing.project}/${thing.fact ?? thing.number}`,
  asks: task.asks,
  isGivenBack: task.state === 'waiting' && task.givenBack !== undefined,
})

const partOf = (tasks: readonly OnQueue[]): PartOfQueue => {
  const left = tasks.length - MOST
  return {
    tasks: tasks.slice(0, MOST).map(({ thing }) => thing),
    more: left > 0 ? say`${Count.inDigits(left)} more.` : null,
  }
}

export const QueuePage = {
  of: (told: readonly QueueOf[], clock: Clock): QueuePage => {
    const tasks = [...repairsIn(told, clock), ...reportsIn(told, clock), ...whysIn(told, clock)]
    const isFree = ({ task }: OnQueue): boolean =>
      task.state === 'waiting' || (task.state === 'in hand' && Task.isSilent(task, clock.now))
    const free = tasks.filter(isFree)

    return {
      says: say`${capital(Count.ofInWords(free.length, 'task'))} can be taken.`,
      free: partOf(free),
      toTake: free.map(toTake),
      inHand: partOf(tasks.filter((one) => !isFree(one))),
      silent: told
        .filter(({ queue }) => queue === null)
        .map(({ project }) => Handover.silent(project)),
    }
  },
} as const
