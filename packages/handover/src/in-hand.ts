import { Task } from '@reflex/tasks'
import { agentName } from './agent-name.ts'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'

/** What somebody said that Reflex did not count. */
export type Said = { readonly words: string; readonly by: string; readonly at: string }

/** How much of what somebody said stands on the first page. */
const LONGEST = 280

/** For a line of its own would look like one of the page. */
const onOneLine = (said: string): string => said.replaceAll(/\s+/g, ' ').trim()

const short = (said: string): string => {
  const line = onOneLine(said)
  return line.length > LONGEST ? `${line.slice(0, LONGEST)}…` : line
}

/** What the agent of a task said, and what a person can do about it. */
export const InHand = {
  onOneLine,

  /** The name of an agent, which it chose itself. */
  shortName: (name: string): string => agentName(short(name)),

  short: ({ words, ...said }: Said): Said => ({ ...said, words: short(words) }),

  /** Whether its agent waits for a person. */
  isAsking: (task: Task): boolean => task.state === 'in hand' && task.question?.chosen === null,

  /** What the agent asks of a person, or null when it asks nothing. */
  asking: (
    task: Task,
    clock: Clock,
  ): { readonly said: Said; readonly choices: readonly Choice[] } | null => {
    if (task.state !== 'in hand' || task.question?.chosen !== null) return null

    const { words, choices, pick, at } = task.question
    return {
      said: { words, by: InHand.shortName(task.agent), at: clock.moment(at) },
      choices: choices.map((offered, nth) => Choice.offered(short(offered), nth, nth === pick)),
    }
  },

  /** The answer to a why. */
  answered: (
    { answer, agent, at }: Extract<Task, { readonly state: 'answered' }>,
    clock: Clock,
  ): Said => ({
    words: answer.trim(),
    by: InHand.shortName(agent),
    at: clock.moment(at),
  }),

  /** The answer to a why, or why the agent gave the task back. */
  said: (task: Task, clock: Clock): Said | null => {
    if (task.state === 'answered') return InHand.answered(task, clock)
    if (task.state !== 'waiting' || task.givenBack === undefined) return null
    const { why, agent } = task.givenBack
    return { words: why.trim(), by: InHand.shortName(agent), at: clock.moment(task.since) }
  },

  /** What a person can take back: a task until an agent has it, a choice until that heard it. */
  toTakeBack: (task: Task, now: number): Choice | null => {
    if (task.state === 'waiting') return Choice.undo
    if (task.state !== 'in hand') return null
    if (task.question?.chosen?.heard === false) return Choice.unchoose
    return Task.isSilent(task, now) ? Choice.undo : null
  },
} as const
