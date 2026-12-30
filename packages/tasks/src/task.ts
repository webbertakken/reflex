import { Version } from '@reflex/problems'

const HOUR_IN_MS = 3_600_000

const MOST_CHARACTERS = 4000

/** A choice has to fit on a button. */
const MOST_IN_A_CHOICE = 80

/** What an agent asks of a person. */
export type Question = {
  readonly words: string
  readonly choices: readonly string[]
  /** The choice that the agent itself would make, counted from 0. */
  readonly pick: number
}

type Choice = {
  readonly choice: number
  readonly at: number
  /** Whether the agent gave a sign since. Then it knows, and the choice stands. */
  readonly heard: boolean
}

type AskedQuestion = Question & { readonly at: number; readonly chosen: Choice | null }

type Waiting = {
  readonly state: 'waiting'
  readonly since: number
  readonly givenBack?: { readonly agent: string; readonly why: string }
}

type InHand = {
  readonly state: 'in hand'
  readonly agent: string
  readonly since: number
  readonly lastSign: number
  readonly question: AskedQuestion | null
}

/** What an agent may say with its repair. */
export type Findings = {
  /** What was wrong. */
  readonly found?: string
  /** What somebody could not do because of it, as in `could not open a room`. */
  readonly noticed?: string
}

type Ended = { readonly at: number } & (
  | ({ readonly state: 'repaired'; readonly agent: string; readonly version: string } & Findings)
  | { readonly state: 'answered'; readonly agent: string; readonly answer: string }
  | { readonly state: 'taken back' }
)

/** What is asked for: the repair of a problem, or why a fact is as it is. */
type Asks = { readonly asks: 'repair' | 'why' }

export type Task = Asks & (Waiting | InHand | Ended)

/** An agent goes by a name of its own: two that share one would both have the task. */
export type ActOfAgent = { readonly agent: string } & (
  | { readonly does: 'take' }
  | { readonly does: 'alive' }
  | { readonly does: 'ask'; readonly question: Question }
  | ({ readonly does: 'done'; readonly version: string } & Findings)
  | { readonly does: 'answer'; readonly words: string }
  | { readonly does: 'give back'; readonly why: string }
)

type ActOfPerson =
  /** Null takes the choice back. */
  { readonly does: 'choose'; readonly choice: number | null } | { readonly does: 'take back' }

export type Act = ActOfAgent | ActOfPerson

/** The task as it is now, or why nothing changed, in words for whoever tried. */
export type Outcome = { readonly task: Task } | { readonly refused: string }

const refuse = (refused: string): Outcome => ({ refused })

const isReadable = (words: string, most = MOST_CHARACTERS): boolean =>
  words.trim() !== '' && words.length <= most

const NOT_READABLE = 'it needs words, and at most 4,000 characters of them'

const isAskable = ({ words, choices, pick }: Question): boolean =>
  isReadable(words) &&
  (choices.length === 2 || choices.length === 3) &&
  choices.every((choice) => isReadable(choice, MOST_IN_A_CHOICE)) &&
  choices[pick] !== undefined

const isSame = (one: Question, other: Question): boolean =>
  JSON.stringify([one.words, one.choices, one.pick]) ===
  JSON.stringify([other.words, other.choices, other.pick])

/** For how long a sign of the agent is due: none is, for as long as it waits for a person. */
const quietFor = ({ lastSign, question }: InHand, now: number): number =>
  question !== null && question.chosen === null
    ? 0
    : now - Math.max(lastSign, question?.chosen?.at ?? 0)

const isSilent = (task: InHand, now: number): boolean => quietFor(task, now) >= HOUR_IN_MS

const handTo = (agent: string, { asks }: Asks, now: number): Outcome => ({
  task: { asks, state: 'in hand', agent, since: now, lastSign: now, question: null },
})

const takeBack = ({ asks }: Asks, now: number): Outcome => ({
  task: { asks, state: 'taken back', at: now },
})

/** The task after its agent gave a sign, which is also when it hears what a person chose. */
const withSign = (task: Asks & InHand, now: number): Asks & InHand => {
  const { question } = task
  if (question === null || question.chosen === null) return { ...task, lastSign: now }

  const chosen = { ...question.chosen, heard: true }
  return { ...task, lastSign: now, question: { ...question, chosen } }
}

const ask = (task: Asks & InHand, question: Question, now: number): Outcome => {
  if (!isAskable(question)) {
    return refuse('a question has words, two or three short choices, and one of them as its pick')
  }
  if (task.question !== null && isSame(task.question, question)) return { task }
  if (task.question?.chosen === null) return refuse('a question is open')

  const { words, choices, pick } = question
  return { task: { ...task, question: { words, choices, pick, at: now, chosen: null } } }
}

const choose = (task: Asks & InHand, choice: number | null, now: number): Outcome => {
  const { question } = task
  if (question === null) return refuse('no question is open')
  if (choice === (question.chosen?.choice ?? null)) return { task }
  if (question.chosen?.heard) return refuse('the agent has heard the choice')
  if (choice === null) return { task: { ...task, question: { ...question, chosen: null } } }
  if (question.choices[choice] === undefined) return refuse('that is not one of its choices')

  return {
    task: { ...task, question: { ...question, chosen: { choice, at: now, heard: false } } },
  }
}

const giveBack = ({ asks, agent }: Asks & InHand, why: string, now: number): Outcome =>
  isReadable(why)
    ? { task: { asks, state: 'waiting', since: now, givenBack: { agent, why } } }
    : refuse(NOT_READABLE)

const findingsIn = ({ found, noticed }: Findings): Findings => ({
  ...(found === undefined ? {} : { found }),
  ...(noticed === undefined ? {} : { noticed }),
})

/** What was found stays with the task when its agent only names another version. */
const repaired = (
  { asks, agent, ...before }: Asks & Findings & { readonly agent: string },
  { version, ...said }: { readonly version: string } & Findings,
  now: number,
): Outcome => {
  if (asks !== 'repair') return refuse('it asks for an answer')
  if (!Version.isName(version)) return refuse('a version is a number like 1.0.4, or a commit')

  if (![said.found, said.noticed].every((words = 'none') => isReadable(words)))
    return refuse(NOT_READABLE)

  const findings = { ...findingsIn(before), ...findingsIn(said) }
  return { task: { asks, state: 'repaired', agent, version, at: now, ...findings } }
}

const answered = ({ asks, agent }: Asks & InHand, answer: string, now: number): Outcome => {
  if (asks !== 'why') return refuse('it asks for a repair')
  if (!isReadable(answer)) return refuse(NOT_READABLE)

  return { task: { asks, state: 'answered', agent, answer, at: now } }
}

const byItsAgent = (task: Asks & InHand, act: ActOfAgent, now: number): Outcome => {
  if (act.does === 'take' || act.does === 'alive') return { task }
  if (act.does === 'ask') return ask(task, act.question, now)
  if (act.does === 'give back') return giveBack(task, act.why, now)

  return act.does === 'done' ? repaired(task, act, now) : answered(task, act.words, now)
}

const whileWaiting = (task: Asks & Waiting, act: Act, now: number): Outcome => {
  if (act.does === 'take') return handTo(act.agent, task, now)
  if (act.does === 'take back') return takeBack(task, now)
  if (act.does === 'choose') return refuse('no question is open')

  const { givenBack } = task
  const isToldAgain =
    act.does === 'give back' && givenBack?.agent === act.agent && givenBack.why === act.why
  return isToldAgain ? { task } : refuse('take it first')
}

const whileInHand = (task: Asks & InHand, act: Act, now: number): Outcome => {
  if (act.does === 'choose') return choose(task, act.choice, now)
  if (act.does === 'take back') {
    return isSilent(task, now) ? takeBack(task, now) : refuse('an agent has it')
  }
  if (act.agent === task.agent) return byItsAgent(withSign(task, now), act, now)

  const isFree = act.does === 'take' && isSilent(task, now)
  return isFree ? handTo(act.agent, task, now) : refuse('another agent has it')
}

const isSameEnd = (task: Ended, act: Act): boolean => {
  if (act.does === 'take back') return task.state === 'taken back'
  if (act.does === 'done') {
    if (task.state !== 'repaired' || task.agent !== act.agent) return false
    const { version, found, noticed } = { ...task, ...findingsIn(act) }
    return version === act.version && found === task.found && noticed === task.noticed
  }
  if (act.does === 'answer') {
    return task.state === 'answered' && task.agent === act.agent && task.answer === act.words
  }
  return false
}

/** A piece of work on the queue: docs/specs/008-tasks/tasks.md. */
export const Task = {
  quietFor,
  isSilent,

  /** Puts a new task on the queue. */
  put: (asks: Task['asks'], now: number): Task => ({ asks, state: 'waiting', since: now }),

  /** What a task becomes when an agent or a person does something with it. */
  after: (task: Task, act: Act, now: number): Outcome => {
    if (task.state === 'waiting') return whileWaiting(task, act, now)
    if (task.state === 'in hand') return whileInHand(task, act, now)

    if (isSameEnd(task, act)) return { task }
    // What it named may have been the wrong one, such as one that never came out.
    const isCorrected = task.state === 'repaired' && act.does === 'done' && act.agent === task.agent
    return isCorrected ? repaired(task, act, now) : refuse('it has ended')
  },
} as const
