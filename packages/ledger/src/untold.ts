import type { Vocabulary } from '@reflex/messages'
import { Column, type Sql } from './sql.ts'
import { whyIn, Whys, type AboutProblem, type WhyInNews } from './whys.ts'

/** A task that somebody who listens has yet to hear of. */
export type NewTask = {
  readonly id: number
  readonly put: number
  readonly users: Vocabulary['users']
} & ({ readonly problem: number; readonly about: AboutProblem } | { readonly why: WhyInNews })

/** What whoever listens was not told yet: docs/specs/008-tasks/tasks.md, "Whoever listens". */
export const Untold = {
  in: (sql: Sql, vocabulary: Vocabulary) => {
    const { aboutProblem } = Whys.in(sql, vocabulary)
    const { users } = vocabulary

    return {
      /** All that waits and was never told, the first one first. */
      all: (): readonly NewTask[] =>
        sql
          .run(
            `SELECT id, problem, put, task, fact, value FROM tasks LEFT JOIN whys USING (id)
            WHERE told IS NULL AND task ->> 'state' = 'waiting' ORDER BY id`,
          )
          .map((row) => {
            const [id, put] = [Column.number(row, 'id'), Column.number(row, 'put')]
            const problem = Column.orNull(row, 'problem')
            if (problem !== null) return { id, put, users, problem, about: aboutProblem(problem) }

            const why = whyIn(row)
            const about = 'problem' in why.fact ? aboutProblem(why.fact.problem) : null
            return { id, put, users, why: { ...why, about } }
          }),

      told: (id: number, now: number): void => {
        sql.run(`UPDATE tasks SET told = ? WHERE id = ?`, now, id)
      },
    }
  },
} as const
