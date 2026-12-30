import { Begins, type Awaits } from './begins.ts'
import type { Clock } from './clock.ts'
import { FirstMessage } from './first-message.ts'
import { say, type Wording } from './wording.ts'

/** So long a project that just began is greeted once its first message came. */
const DAY = 86_400_000

export type BeginningStep = {
  readonly is: 'key' | 'agent' | 'message' | 'repairs'
  readonly stands: 'done' | 'now' | 'later'
  readonly name: Wording
  readonly says: Wording
  /** For whoever reads it on a phone: what to open where the agent works, or nothing where any device will do. */
  readonly there?: Awaits
}

/** The way from nothing to the first message: docs/specs/014-accounts/accounts.md, "The first minute". */
export type Beginning = {
  /** Which step it waits for, or that nothing is left to wait for. */
  readonly stands: Exclude<BeginningStep['is'], 'repairs'> | 'told'
  /** The project that began, once an agent handed over what it may tell. */
  readonly project: string | null
  readonly says: Wording
  readonly below: Wording
  readonly steps: readonly BeginningStep[]
  /** What somebody hands to an agent, so that a project begins to tell something. */
  readonly words: string
  /** The same once it was set up and no message comes, or null before that. */
  readonly missed: string | null
}

type Began = {
  readonly project: string
  /** When an agent handed over what it may tell. */
  readonly since: number
  /** Whether a message came, or null when it did not answer. */
  readonly hasTold: boolean | null
  /** When a test told something, where nothing else ever did. */
  readonly onlyChecked?: number | undefined
}

type Known = {
  readonly origin: string
  /** The name of the account, or null at home, where nobody needs a key. */
  readonly account: string | null
  /** Whether agents look for its tasks already, or nothing where that is no step of this way. */
  readonly hasAgents?: boolean
  readonly clock: Clock
}

const nameOf = (text: string) => ({ is: 'name', text }) as const

const KEY = {
  now: {
    name: say`Make a key`,
    says: say`Your agent needs it to get in here. You see it once, so make it on the computer on which your agent works. If it is lost, you make another.`,
  },
  done: {
    name: say`The key is made`,
    says: say`Your agent tells you where to put it. It never belongs in a chat.`,
  },
}

const agentIn = (stands: BeginningStep['stands'], began: Began | null) => {
  if (began !== null) {
    return {
      name: say`Your agent set up ${nameOf(began.project)}`,
      says: say`Reflex knows what can be counted in it.`,
    }
  }
  return stands === 'now'
    ? {
        name: say`Paste these words to your agent`,
        says: say`Do it in the repository of your project. Your agent counts errors and use first, and then asks you what else is worth counting.`,
      }
    : {
        name: say`Paste some words to your agent`,
        says: say`It sets up Reflex in the repository of your project.`,
      }
}

const messageIn = (stands: BeginningStep['stands'], began: Began | null) => {
  if (began === null) {
    return {
      name: say`Use your project once`,
      says: say`Release it with Reflex in it, and open or run it. That sends its first message, which shows here by itself.`,
    }
  }
  return stands === 'now'
    ? {
        name: say`Use ${nameOf(began.project)} once`,
        says: say`Release the version that has Reflex in it, and open or run it yourself. That sends its first message, which shows here within seconds. Nothing has to go wrong for it.`,
      }
    : { name: say`The first message came`, says: say`Reflex hears it from now on.` }
}

const repairsIn = (stands: BeginningStep['stands']) => {
  if (stands === 'done') {
    return { name: say`Agents do the repairs`, says: say`They look here for what is to be done.` }
  }
  return {
    name: say`Let agents do the repairs`,
    says:
      stands === 'later'
        ? say`Not needed to begin. You do it once for all your projects, whenever you like.`
        : say`Until then each repair waits for you. Paste these words to an agent on the computer on which the work is to be done, once for all your projects. It asks you how far a repair goes without you.`,
  }
}

const STEPS = ['key', 'agent', 'message', 'repairs'] as const

/** What stands at the top, by what it waits for. */
const headOf = (stands: Beginning['stands'], began: Began | null, { account, clock }: Known) => {
  if (stands === 'key') {
    return {
      says: say`Your first project is three steps away.`,
      below: say`A key, an agent that does the work, and a first message. You write no code.`,
    }
  }
  if (began === null) {
    return {
      says: say`Now tell your agent.`,
      below:
        account === null
          ? say`Paste the words below to it. This page goes on by itself.`
          : say`Keep the key where you keep secrets, until your agent tells you where it goes. Paste the words below to it. This page goes on by itself.`,
    }
  }
  const name = nameOf(began.project)
  return stands === 'told'
    ? {
        says: say`The first message of ${name} came.`,
        below: say`Its page says from now on what goes wrong in it, and what an agent can repair.`,
      }
    : {
        says: say`${name} is set up. Now use it once.`,
        below: say`${FirstMessage.since(began, clock)} This page shows it by itself.`,
      }
}

/** The project that is waited for or greeted, or null where one of them told something long ago. */
const beganOf = (projects: readonly Began[], { clock }: Known): Began | null => {
  const latest = projects.reduce((one, other) => (other.since > one.since ? other : one))
  if (projects.every(({ hasTold }) => hasTold === false)) return latest

  // Where several tell something already, none of them is the first any more.
  const [told, ...others] = projects.filter(({ hasTold }) => hasTold !== false)
  const isYoung = projects.every(({ since }) => clock.now - since < DAY)
  return told?.hasTold === true && others.length === 0 && isYoung ? told : null
}

const stepsFrom = (stands: Beginning['stands'], began: Began | null, known: Known) => {
  const { account, hasAgents } = known
  const its = STEPS.filter((step) =>
    step === 'key' ? account !== null : step !== 'repairs' || hasAgents !== undefined,
  )
  const at = its.indexOf(stands === 'told' ? 'repairs' : stands)
  return its.map((is, nth): BeginningStep => {
    const isDone = is === 'repairs' ? hasAgents === true : stands === 'told' || nth < at
    const step = isDone ? 'done' : nth === at ? 'now' : 'later'
    if (is === 'key') {
      return step === 'now'
        ? { is, stands: step, ...KEY.now, there: Begins.there(known.origin, `${account}`) }
        : { is, stands: step, ...KEY.done }
    }
    if (is === 'repairs') return { is, stands: step, ...repairsIn(step) }
    const said = is === 'agent' ? agentIn(step, began) : messageIn(step, began)
    return { is, stands: step, ...said }
  })
}

const wholeOf = (stands: Beginning['stands'], began: Began | null, known: Known): Beginning => ({
  stands,
  project: began?.project ?? null,
  ...headOf(stands, began, known),
  steps: stepsFrom(stands, began, known),
  words: Begins.project(known.origin, known.account),
  missed:
    stands === 'message' && began !== null
      ? Begins.missed(known.origin, began.project, known.account !== null)
      : null,
})

export const Beginning = {
  /** How a project begins of which nothing is there yet. */
  next: (known: Known, hasKey: boolean): Beginning =>
    wholeOf(known.account === null || hasKey ? 'agent' : 'key', null, known),

  /** What this project waits for, which never told anything. */
  awaits: (known: Known, its: Omit<Began, 'hasTold'>): Beginning =>
    wholeOf('message', { ...its, hasTold: false }, known),

  /** How the first of these goes on, or null once it told something long ago. */
  first: (known: Known, projects: readonly Began[]): Beginning | null => {
    const began = beganOf(projects, known)
    return began && wholeOf(began.hasTold === true ? 'told' : 'message', began, known)
  },
} as const
