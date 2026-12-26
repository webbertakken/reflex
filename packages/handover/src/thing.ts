import type { Asking, ProblemInNews } from '@reflex/ledger'
import { Proof, type Standing } from '@reflex/problems'
import { Task } from '@reflex/tasks'
import { Chart } from './chart.ts'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'
import { Handover, type RepairStanding } from './handover.ts'
import { say, type Wording } from './wording.ts'

/** How much of what somebody said stands on the page. */
const LONGEST_SAID = 280

/** How a thing is known, or what it asks, in the word that stands before it. */
export type Mark =
  | 'needs a person'
  | 'failed'
  | 'proven'
  | `proving ${number} of 3`
  | 'said'
  | 'in hand'
  | 'waiting'

/** A problem on the page, or a kind of repair that asks for trust. What is not there is not told. */
export type Thing = {
  readonly product: string
  /** What people and agents call a problem by. A kind of repair has none. */
  readonly number?: number
  readonly mark: Mark
  readonly says: Wording
  /** Where its repair stands. */
  readonly stands?: Wording
  /** The known words of its errors, unless it says those already. */
  readonly words?: string
  readonly kind?: string
  readonly counted?: Wording
  readonly said?: { readonly words: string; readonly by: string; readonly at: string }
  /** Its errors by the hour. */
  readonly chart?: Chart
  /** How many repairs of its kind held. */
  readonly held?: number
  readonly withoutYou?: Wording
  readonly choices?: readonly Choice[]
}

/** A problem, as its product tells of it. */
export type Found = { readonly product: string; readonly problem: ProblemInNews }

/** What somebody said, on one line, for a line of its own would look like one of the page. */
const onOneLine = (said: string): string => {
  const line = said.replaceAll(/\s+/g, ' ').trim()
  return line.length > LONGEST_SAID ? `${line.slice(0, LONGEST_SAID)}…` : line
}

const markOf = (standing: Standing): Mark => {
  if (standing.state === 'being proven') return `proving ${standing.thirds} of 3`
  if (standing.state === 'repaired') return 'said'
  return standing.state === 'proven' || standing.state === 'in hand' ? standing.state : 'waiting'
}

const about = ({ product, problem }: Found, clock: Clock) => {
  const { number, sentence, step } = problem
  const chart = Chart.of(problem, clock)
  return {
    product,
    number,
    says: Handover.heading(sentence, step),
    ...(sentence?.means === undefined ? {} : { words: sentence.words }),
    ...(chart === null ? {} : { chart }),
  }
}

const countedOf = ({ errors, first, versions }: ProblemInNews, clock: Clock): Wording => {
  const having = versions.filter((one) => one.errors > 0).map(({ version }) => version.name)
  return Handover.counted({ errors, projects: null, first, versions: having }, clock)
}

const repairIn = (version: string, standing: Standing, now: number): RepairStanding => {
  if (standing.state === 'being proven') {
    const { state, runs } = standing
    return { version, state, runs, provenAt: Proof.provenAt(standing, now) }
  }
  return standing.state === 'proven' || standing.state === 'back'
    ? { version, ...standing }
    : { version, state: 'repaired' }
}

const standsOf = ({ standing, task }: ProblemInNews, clock: Clock): Wording =>
  task?.state === 'repaired'
    ? Handover.repair(repairIn(task.version, standing, clock.now), clock)
    : Handover.inHand(task, clock)

/** What a person can take back: a task until an agent has it, and a choice until that heard it. */
const toTakeBack = (task: Task | null, now: number): Choice | null => {
  if (task?.state === 'waiting') return Choice.undo
  if (task?.state !== 'in hand') return null
  if (task.question?.chosen?.heard === false) return Choice.unchoose
  return Task.isSilent(task, now) ? Choice.undo : null
}

export const Thing = {
  /** Asks whether a problem is to be repaired, or what its agent wants to know. */
  toDecide: (found: Found, clock: Clock): Thing => {
    const { task, rate } = found.problem
    const asked = task?.state === 'in hand' ? { by: task.agent, question: task.question } : null
    const thing = {
      ...about(found, clock),
      mark: 'needs a person',
      counted: countedOf(found.problem, clock),
    } as const
    if (!asked?.question) {
      return {
        ...thing,
        withoutYou: Handover.withoutYou({ waitsFor: 'a go', ...rate }),
        choices: [Choice.repair, Choice.onlyCount, Choice.later],
      }
    }

    const { words, choices, pick, at } = asked.question
    return {
      ...thing,
      said: { words: onOneLine(words), by: onOneLine(asked.by), at: clock.moment(at) },
      withoutYou: Handover.withoutYou({ waitsFor: 'an answer' }),
      choices: [
        ...choices.map((offered, nth) => Choice.offered(onOneLine(offered), nth, nth === pick)),
        Choice.later,
      ],
    }
  },

  /** Asks whether the next repair of a kind may go without a person. */
  ofTrust: (product: string, { kind, held }: Asking): Thing => ({
    product,
    mark: 'needs a person',
    says: Handover.trust(held),
    kind,
    held,
    withoutYou: Handover.withoutYou({ waitsFor: 'trust' }),
    choices: [...Choice.trust(kind), Choice.later],
  }),

  /** Tells of a repair that did not hold. */
  toCheck: (found: Found, clock: Clock): Thing => ({
    ...about(found, clock),
    mark: 'failed',
    stands: standsOf(found.problem, clock),
    withoutYou: Handover.withoutYou({ waitsFor: 'a go', ...found.problem.rate }),
    choices: [Choice.repair, Choice.onlyCount, Choice.later],
  }),

  /** Tells of what goes on, or went well, without anybody. */
  toLookAt: (found: Found, clock: Clock): Thing => {
    const { words: _, ...rest } = about(found, clock)
    const stands = standsOf(found.problem, clock)
    const back = toTakeBack(found.problem.task, clock.now)
    return {
      ...rest,
      mark: markOf(found.problem.standing),
      ...(back === null ? {} : { choices: [back] }),
      stands: found.problem.wentByItself ? say`${stands} ${Handover.byItself}` : stands,
    }
  },
} as const
