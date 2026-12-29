import type { Task } from '@reflex/tasks'
import { InHand } from './in-hand.ts'
import { say, type Wording } from './wording.ts'

/** A fault may end in a repair or an answer, and what is measured in a commit. */
type About = { readonly isOfFault?: boolean; readonly isMeasured?: boolean | undefined }

/** What an agent is told once it did something: docs/specs/008-tasks/tasks.md, "The way in for agents". */
export const ForAgent = {
  /** Whether a question of the agent is still open. */
  isAsking: (task: Task): boolean => task.state === 'in hand' && task.question?.chosen === null,

  /** How its task stands now, by the address of that. */
  stands: (called: string, task: Task, { isOfFault, isMeasured }: About = {}): Wording => {
    switch (task.state) {
      case 'waiting':
        return say`${called} waits for the next agent.`
      case 'repaired':
        return say`${called} is said to be repaired in ${{ is: 'version', text: task.version }}. ${isMeasured ? 'Rounds of that commit and later ones tell' : 'Reflex counts from now on'} whether that holds.`
      case 'answered':
        return say`Your answer stands at ${called}.`
      case 'taken back':
        return say`A person took ${called} off the queue.`
      default: {
        const { question } = task
        if (question === null) {
          const [done, answer] = [
            `done ${called} <${isMeasured ? 'commit' : 'version'}>`,
            `answer ${called} <words>`,
          ]
          const end = task.asks === 'repair' ? done : answer
          return say`${called} is yours. After an hour without a sign of life another agent may take it. End it with: reflex ${isOfFault ? `${done}, or, when there is nothing to repair: reflex ${answer}` : end}`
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
