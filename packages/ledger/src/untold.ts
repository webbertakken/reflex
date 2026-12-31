import type { Vocabulary } from '@reflex/messages'
import type { AboutProblem } from './problems.ts'
import { Column, type Sql } from './sql.ts'
import { whyIn, Whys, type WhyInNews } from './whys.ts'

/** A task that somebody who listens has yet to hear of. */
export type NewTask = {
  readonly id: number
  readonly put: number
  readonly users: Vocabulary['users']
} & (
  | { readonly problem: number; readonly about: AboutProblem }
  | { readonly why: WhyInNews }
  | { readonly report: number }
)

/** What whoever listens was not told yet: docs/specs/008-tasks/tasks.md, "Whoever listens". */
export const Untold = {
  in: (sql: Sql, vocabulary: Vocabulary) => {
    const { aboutProblem, about } = Whys.in(sql, vocabulary)
    const { users } = vocabulary

    return {
      /** All that waits and was never told, the first one first. */
      all: (): readonly NewTask[] =>
        sql
          .run(
            `SELECT id, problem, report, put, task, fact, value, measured FROM tasks LEFT JOIN whys USING (id)
            WHERE told IS NULL AND task ->> 'state' = 'waiting' ORDER BY id`,
          )
          .map((row) => {
            const [id, put] = [Column.number(row, 'id'), Column.number(row, 'put')]
            const problem = Column.orNull(row, 'problem')
            if (problem !== null) return { id, put, users, problem, about: aboutProblem(problem) }

            const report = Column.orNull(row, 'report')
            if (report !== null) return { id, put, users, report }

            const why = whyIn(row)
            return { id, put, users, why: { ...why, about: about(why.fact) } }
          }),

      told: (id: number, now: number): void => {
        sql.run(`UPDATE tasks SET told = ? WHERE id = ?`, now, id)
      },
    }
  },
} as const
