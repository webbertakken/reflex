import { Task, type Act } from '@reflex/tasks'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

/** The task of a problem, and what became of its repair. */
export type TaskKept = {
  readonly id: number
  readonly problem: number
  readonly task: Task
  /** Whether it went onto the queue without a person, for its kind of repair was trusted. */
  readonly wentByItself: boolean
  readonly proven: number | null
  readonly failed: number | null
}

export type ActKept = { readonly at: number; readonly act: Act }

const isTask = (value: unknown): value is Task =>
  typeof value === 'object' && value !== null && 'asks' in value && 'state' in value

const isAct = (value: unknown): value is Act =>
  typeof value === 'object' && value !== null && 'does' in value

const keptIn = (row: Row): TaskKept => ({
  id: Column.number(row, 'id'),
  problem: Column.number(row, 'problem'),
  task: Column.json(row, 'task', isTask),
  wentByItself: Column.number(row, 'by_itself') === 1,
  proven: Column.orNull(row, 'proven'),
  failed: Column.orNull(row, 'failed'),
})

/** All that a task tells, but for when its agent gave a sign of life. */
const withoutSigns = (task: Task): string =>
  JSON.stringify(task, (key, value: unknown) =>
    key === 'lastSign' || key === 'heard' ? undefined : value,
  )

/** The tasks that ask for a repair, with all that was done to them. */
export const Tasks = {
  in: (sql: Sql) => ({
    put: (problem: number, wentByItself: boolean, now: number): void => {
      sql.run(
        `INSERT INTO tasks (problem, by_itself, task) VALUES (?, ?, ?)`,
        problem,
        wentByItself ? 1 : 0,
        JSON.stringify(Task.put('repair', now)),
      )
    },

    /** The last task of a problem that was not taken back, for that is as if it never was. */
    current: (problem: number): TaskKept | null => {
      const [row] = sql.run(
        `SELECT * FROM tasks WHERE problem = ? AND task ->> 'state' <> 'taken back'
        ORDER BY id DESC LIMIT 1`,
        problem,
      )
      return row === undefined ? null : keptIn(row)
    },

    /** The repairs of which nobody knows yet whether they hold. */
    toJudge: (): TaskKept[] =>
      sql
        .run(
          `SELECT * FROM tasks INDEXED BY tasks_to_judge
          WHERE proven IS NULL AND failed IS NULL AND task ->> 'state' = 'repaired'`,
        )
        .map(keptIn),

    /** Keeps how a task stands after an act, and the act too when it told something new. */
    done: ({ id, task: before }: TaskKept, act: Act, after: Task, now: number): void => {
      sql.run(`UPDATE tasks SET task = ? WHERE id = ?`, JSON.stringify(after), id)
      if (withoutSigns(before) === withoutSigns(after)) return

      sql.run(
        `INSERT INTO acts (task, nth, at, act)
        SELECT ?1, count(*), ?2, ?3 FROM acts WHERE task = ?1`,
        id,
        now,
        JSON.stringify(act),
      )
    },

    judge: ({ id }: TaskKept, verdict: 'proven' | 'failed', now: number): void => {
      sql.run(`UPDATE tasks SET ${verdict} = ? WHERE id = ?`, now, id)
    },

    /** All that was done to every task of a problem, in its order. */
    acts: (problem: number): ActKept[] =>
      sql
        .run(
          `SELECT at, act FROM tasks JOIN acts ON acts.task = tasks.id
          WHERE problem = ? ORDER BY tasks.id, nth`,
          problem,
        )
        .map((row) => ({ at: Column.number(row, 'at'), act: Column.json(row, 'act', isAct) })),

    /** How many repairs were proven since a moment, and how many did not hold. */
    judgedSince: (moment: number): { readonly proven: number; readonly failed: number } => {
      const row = onlyRow(
        sql.run(
          `SELECT count(*) FILTER (WHERE proven >= ?1 AND failed IS NULL) AS proven,
            count(*) FILTER (WHERE failed >= ?1) AS failed FROM tasks`,
          moment,
        ),
      )
      return { proven: Column.number(row, 'proven'), failed: Column.number(row, 'failed') }
    },
  }),
} as const
