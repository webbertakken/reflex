import { FactAt, type Queue, type QueuedRepair, type WhyInNews } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, Handover } from './handover.ts'
import type { Thing } from './thing.ts'
import { Why } from './why.ts'
import { say, type Wording } from './wording.ts'

/** What a product has on its queue, or null when it does not answer. */
export type QueueOf = { readonly product: string; readonly queue: Queue | null }

type PartOfQueue = { readonly tasks: readonly Thing[]; readonly more: Wording | null }

/** What is open on the queue, for an agent: docs/specs/008-tasks/tasks.md, "The way in for agents". */
export type QueuePage = {
  readonly says: Wording
  readonly free: PartOfQueue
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
    .flatMap(({ product, queue }) => (queue?.repairs ?? []).map((repair) => ({ product, repair })))
    .toSorted((one, other) => costOf(other.repair) - costOf(one.repair))
    .map(({ product, repair: { number, sentence, step, task } }) => ({
      task,
      thing: {
        product,
        number,
        says: Handover.heading(sentence, step),
        ...howItStands(task, clock),
      },
    }))

const whyOnQueue = (
  product: string,
  users: Queue['users'],
  why: WhyInNews,
  clock: Clock,
): OnQueue => ({
  task: why.task,
  thing: {
    product,
    fact: FactAt.address(why.fact),
    says: Why.asks(why, users, clock),
    ...(why.about && { about: Handover.heading(why.about.sentence, why.about.step) }),
    ...howItStands(why.task, clock),
  },
})

const whysIn = (told: readonly QueueOf[], clock: Clock): readonly OnQueue[] =>
  told.flatMap(({ product, queue }) =>
    queue === null ? [] : queue.whys.map((why) => whyOnQueue(product, queue.users, why, clock)),
  )

const partOf = (tasks: readonly OnQueue[]): PartOfQueue => {
  const left = tasks.length - MOST
  return {
    tasks: tasks.slice(0, MOST).map(({ thing }) => thing),
    more: left > 0 ? say`${Count.inDigits(left)} more.` : null,
  }
}

export const QueuePage = {
  of: (told: readonly QueueOf[], clock: Clock): QueuePage => {
    const tasks = [...repairsIn(told, clock), ...whysIn(told, clock)]
    const isFree = ({ task }: OnQueue): boolean =>
      task.state === 'waiting' || (task.state === 'in hand' && Task.isSilent(task, clock.now))
    const free = tasks.filter(isFree)

    return {
      says: say`${capital(Count.ofInWords(free.length, 'task'))} can be taken.`,
      free: partOf(free),
      inHand: partOf(tasks.filter((one) => !isFree(one))),
      silent: told
        .filter(({ queue }) => queue === null)
        .map(({ product }) => Handover.silent(product)),
    }
  },
} as const
