import type { GoesWith } from '@reflex/reports'
import type { Task } from '@reflex/tasks'
import { InHand } from './in-hand.ts'
import { ReportTold } from './report-told.ts'
import { say, type Wording } from './wording.ts'

/** A fault may end in a repair or an answer, and what is measured in a commit. */
type About = {
  readonly isOfFault?: boolean
  readonly isMeasured?: boolean | undefined
  /** What came out meanwhile, when nobody ever heard of the version of its repair. */
  readonly newer?: string | undefined
  /** The version that the reporter of it waits for, when nobody has that yet. */
  readonly waitsFor?: string | undefined
  /** What a report goes with from now on. */
  readonly joined?: GoesWith | undefined
  /** How many people wrote about a problem, and read what its repair was ended with. */
  readonly tells?: number | undefined
}

const repairedIn = (
  called: string,
  version: string,
  { isMeasured, newer, tells = 0 }: About,
): Wording => {
  const its = { is: 'version', text: version } as const
  const said = say`${called} is said to be repaired in ${its}.`
  if (isMeasured) return say`${said} Rounds of that commit and later ones tell whether that holds.`
  const heard =
    tells === 0
      ? ''
      : ` ${tells === 1 ? 'Whoever wrote about it reads' : `The ${tells} people who wrote about it read`} your words once it came out.`
  if (newer === undefined) return say`${said} Reflex counts from now on whether that holds.${heard}`

  const other = { is: 'version', text: newer } as const
  return say`${said} Nobody told Reflex of that version yet, and ${other} came out since you took this. When that one has the repair too, name it instead, or its runs count as those without it: reflex done ${called} ${newer}`
}

const toldIn = (
  called: string,
  { version }: Extract<Task, { readonly state: 'told' }>,
  { waitsFor }: About,
): Wording => {
  if (version === null)
    return say`The reporter of ${called} reads that it will not be done, and why.`
  const its = { is: 'version', text: version } as const
  return waitsFor === undefined
    ? say`The reporter of ${called} reads your words now, for ${its} is out.`
    : say`Your words are kept. The reporter of ${called} reads them once ${its} came out, of which nobody told Reflex yet. Name another version if that is the wrong one, with the same words.`
}

/** How a task ends, by what it asks. */
const endOf = (
  called: string,
  asks: Task['asks'],
  { isOfFault, isMeasured, tells = 0 }: About,
): string => {
  if (asks === 'report') {
    return `done ${called} <version> --tell <words to its reporter>, or, when it will not be done: reflex decline ${called} --tell <words>`
  }
  const done = `done ${called} <${isMeasured ? 'commit' : 'version'}>${tells > 0 ? ' --tell <what is different for the people who wrote about it>' : ''}`
  const answer = `answer ${called} <words>`
  if (isOfFault) return `${done}, or, when there is nothing to repair: reflex ${answer}`
  return asks === 'repair' ? done : answer
}

/** What an agent is told once it did something: docs/specs/008-tasks/tasks.md, "The way in for agents". */
export const ForAgent = {
  /** Whether a question of the agent is still open. */
  isAsking: (task: Task): boolean => task.state === 'in hand' && task.question?.chosen === null,

  /** How its task stands now, by the address of that. */
  stands: (called: string, task: Task, about: About = {}): Wording => {
    switch (task.state) {
      case 'waiting':
        return say`${called} waits for the next agent.`
      case 'repaired':
        return repairedIn(called, task.version, about)
      case 'answered':
        return say`Your answer stands at ${called}.`
      case 'told':
        return toldIn(called, task, about)
      case 'taken back':
        return about.joined === undefined
          ? say`A person took ${called} off the queue.`
          : say`${called} goes with ${ReportTold.goesWith(about.joined)} now. Whoever ends that answers its reporter too.`
      default: {
        const { question } = task
        if (question === null) {
          return say`${called} is yours. After an hour without a sign of life another agent may take it. End it with: reflex ${endOf(called, task.asks, about)}`
        }
        if (question.chosen === null) {
          return say`Nobody has chosen yet. ${called} stays yours meanwhile, and no sign of life is asked of you.`
        }
        const chosen = InHand.onOneLine(String(question.choices[question.chosen.choice]))
        return say`Somebody chose "${chosen}". ${called} is yours, and a sign of life is due within the hour.`
      }
    }
  },
} as const
