import { Address } from './address.ts'
import { Brief } from './brief.ts'

/** What a person lets run by itself: docs/specs/012-command-line/commands.md, "Work that starts by itself". */
export type Work = {
  readonly project: string
  /** The agent of that person, which gets its brief as the last word. */
  readonly agent: readonly string[]
  /** How often an agent is started in any 24 hours, at most. */
  readonly aDay: number
  /** How long one may run. */
  readonly hours: number
}

type Answer = { readonly status: number; readonly words: string }

export type AroundWork = {
  /** Null when nobody answers there. */
  readonly ask: (path: string, init?: RequestInit, accept?: string) => Promise<Answer | null>
  /** Whether this machine has a program of that name. */
  readonly has: (program: string) => Promise<boolean>
  /** Runs a program until it ends or is stopped, and gives what it ended with. */
  readonly start: (
    words: readonly string[],
    env: Readonly<Record<string, string>>,
    stop: AbortSignal,
  ) => Promise<string>
  /** How an agent does a task. */
  readonly steps: () => Promise<string>
  /** Ends sooner when it is stopped. */
  readonly wait: (time: number, stop?: AbortSignal) => Promise<unknown>
  readonly now: () => number
  readonly nameOfItsOwn: () => string
  readonly say: (words: string) => void
  readonly complain: (words: string) => void
}

/** A task that is ours, under the name that has it. */
type Ours = { readonly task: string; readonly at: string; readonly name: string }

/** One that can be taken, and the path at which that is done. */
type Free = { readonly task: string; readonly at: string; readonly isGivenBack: boolean }

const BETWEEN_TWO_LOOKS = 15_000
const BETWEEN_TWO_SIGNS = 5 * 60_000
const HOUR = 3_600_000
const DAY = 24 * HOUR

/** What an agent is asked before it gets a task, and how long it may think about that. */
const TRIAL = 'Answer with the word ready, and do nothing else.'
const MOST_OF_A_TRIAL = 5 * 60_000

/** How often an agent may end without saying how its task stands. */
const MOST_FAILURES = 3

/** The status while nobody chose yet. */
const NOT_YET = 202

const freeOf = (one: unknown): Free | [] => {
  const isTold = typeof one === 'object' && one !== null && 'task' in one && 'isGivenBack' in one
  const at = isTold ? Address.ofAct(`/${String(one.task)}`) : null
  return !isTold || at === null
    ? []
    : { task: String(one.task), at, isGivenBack: one.isGivenBack === true }
}

/** The tasks that can be taken, or null when this is no such list. */
const freeIn = (words: string): readonly Free[] | null => {
  try {
    const told: unknown = JSON.parse(words)
    return Array.isArray(told) ? told.flatMap(freeOf) : null
  } catch {
    return null
  }
}

/** Whether asking the same again can help: Reflex is away, broke, or was asked too much. */
const canPass = (answer: Answer | null): answer is null =>
  answer === null || answer.status >= 500 || answer.status === 429

/** Starts an agent for each task, one after the other, until something is wrong with that. */
export const work = async (
  { project, agent, aDay, hours }: Work,
  around: AroundWork,
): Promise<1 | 2> => {
  const { ask, wait, now, complain } = around
  const [program = ''] = agent
  if (!(await around.has(program))) {
    complain(`There is no program ${program} here.`)
    return 2
  }

  const steps = await around.steps()
  const say = (words: string) => around.say(`${new Date(now()).toISOString()} ${words}`)

  /** When an agent was started in the last 24 hours. */
  let starts: readonly number[] = []
  /** Tasks whose agent ended before they did, each with how often that was. */
  const left = new Map<string, { readonly ours: Ours; readonly failures: number }>()

  const tell = ({ at, name }: Ours, act: Readonly<Record<string, string>>) =>
    ask(at, { method: 'POST', body: JSON.stringify({ agent: name, ...act }) })

  /** Whether the agent answers at all here, so that one that is not signed in spoils no task. */
  let isTried = false
  const howItAnswers = async (): Promise<string> => {
    const [stop, ended] = [new AbortController(), new AbortController()]
    const running = around.start([...agent, TRIAL], {}, stop.signal).finally(() => ended.abort())
    await wait(MOST_OF_A_TRIAL, ended.signal)
    if (!ended.signal.aborted) stop.abort()
    return running
  }

  /** One of ours that can go on: a person chose, or its agent broke off. */
  const goesOn = async (): Promise<Ours | null> => {
    for (const [task, { ours }] of left) {
      const answer = await tell(ours, { does: 'alive' })
      if (canPass(answer) || answer.status === NOT_YET) continue
      if (answer.status === 200) return ours

      say(`${task}: ${answer.words}`)
      left.delete(task)
    }
    return null
  }

  /** The first new one that Reflex gives us, or null when there is none, or why none will ever come. */
  const takesNew = async (): Promise<Ours | null | { readonly wrong: string }> => {
    const answer = await ask(`/${project}/queue`, {}, 'application/json')
    if (canPass(answer)) return null
    if (answer.status >= 400) {
      return { wrong: answer.status === 401 ? `${answer.words} Set REFLEX_KEY.` : answer.words }
    }
    const free = freeIn(answer.words)
    if (free === null)
      return { wrong: 'This Reflex is older than this command, and cannot do this.' }

    const fresh = free.filter((one) => !one.isGivenBack && !left.has(one.task))
    if (fresh.length > 0 && !isTried) {
      const how = await howItAnswers()
      if (how !== '0') {
        return {
          wrong: `${program} does not work here: it ended with ${how} when it was asked for one word. No task was taken.`,
        }
      }
      isTried = true
    }
    for (const { task, at } of fresh) {
      const ours = { task, at, name: around.nameOfItsOwn() }
      const taken = await tell(ours, { does: 'take' })
      if (taken?.status === 200) return ours
    }
    return null
  }

  /** Runs the agent, and gives a sign of life for it as long as it runs. */
  const run = async (ours: Ours): Promise<string> => {
    const { task, name } = ours
    const [stop, ended] = [new AbortController(), new AbortController()]
    const until = now() + hours * HOUR
    const brief = Brief.of({ task, name, hours, steps })
    const running = around
      .start([...agent, brief], { REFLEX_AGENT: name, REFLEX_TASK: task }, stop.signal)
      .finally(() => ended.abort())

    while (!ended.signal.aborted) {
      await wait(Math.min(BETWEEN_TWO_SIGNS, until - now()), ended.signal)
      if (ended.signal.aborted) break
      if (now() >= until) {
        stop.abort()
        break
      }
      await tell(ours, { does: 'alive' })
    }
    return running
  }

  /** How a task stands, however long Reflex is away. */
  const standsOf = async (ours: Ours): Promise<Answer> => {
    for (;;) {
      const answer = await tell(ours, { does: 'alive' })
      if (!canPass(answer)) return answer
      await wait(BETWEEN_TWO_LOOKS)
    }
  }

  /** Does one, and says whether something is wrong with the agent itself. */
  const does = async (ours: Ours): Promise<boolean> => {
    const { task, name } = ours
    const failures = (left.get(task)?.failures ?? 0) + 1
    starts = [...starts, now()]
    say(`${task}: starts ${program} as ${name}.`)
    say(`${task}: ${program} ended with ${await run(ours)}.`)

    const answer = await standsOf(ours)
    if (answer.status === NOT_YET) {
      say(`${task}: ${answer.words}`)
      left.set(task, { ours, failures: 0 })
      return true
    }
    if (answer.status >= 400) {
      left.delete(task)
      return true
    }
    if (failures < MOST_FAILURES) {
      left.set(task, { ours, failures })
      return true
    }
    await tell(ours, {
      does: 'give back',
      why: `The agent was started ${failures} times, and ended each time without saying how this stands.`,
    })
    complain(
      `${program} ended ${failures} times without saying how ${task} stands. It was given back.`,
    )
    return false
  }

  say(`Waits for a task of ${project}.`)
  for (;;) {
    starts = starts.filter((at) => at > now() - DAY)
    const next = starts.length < aDay ? ((await goesOn()) ?? (await takesNew())) : null
    if (next === null) await wait(BETWEEN_TWO_LOOKS)
    else if ('wrong' in next) {
      complain(next.wrong)
      return 1
    } else if (!(await does(next))) return 1
  }
}
