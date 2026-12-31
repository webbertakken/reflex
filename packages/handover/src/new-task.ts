import { FactAt, type NewTask } from '@reflex/ledger'
import type { Task } from '@reflex/tasks'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import { Why } from './why.ts'
import { Wording } from './wording.ts'

/** What whoever listens is told of a new task: docs/specs/008-tasks/tasks.md, "Whoever listens". */
export type TaskTold = {
  /** Its address, as in `harbour/51/errors`. */
  readonly task: string
  readonly asks: Task['asks']
  readonly says: string
}

export const TaskTold = {
  of: (project: string, task: NewTask, clock: Clock): TaskTold => {
    if ('problem' in task) {
      const says = Wording.text(Handover.heading(task.about))
      return { task: `${project}/${task.problem}`, asks: 'repair', says }
    }

    if ('report' in task) {
      // Its words are of somebody else, so they wait where they stand in a frame.
      const says = 'Somebody reports something, and waits for an answer.'
      return { task: `${project}/reports/${task.report}`, asks: 'report', says }
    }

    const { why, users } = task
    const says = Wording.text(Why.asks(why, users, clock))
    return { task: `${project}/${FactAt.address(why.fact)}`, asks: why.task.asks, says }
  },
} as const
