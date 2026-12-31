import { Task, type Act } from '@reflex/tasks'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

type Kept = { readonly id: number; readonly task: Task }

/** The task of a problem, and what became of its repair. */
export type TaskKept = Kept & {
  readonly problem: number
  /** Whether it went onto the queue without a person, by autofix or since its kind of repair was trusted. */
  readonly wentByItself: boolean
  /** When its repair was found proven, and how many errors were to be expected by then. */
  readonly proven: number | null
  readonly expected: number | null
  readonly failed: number | null
}

/** A sign of life tells nothing once the next one came, so none is kept. */
type ActThatTells = Exclude<Act, { readonly does: 'alive' }>

export type ActKept = { readonly at: number; readonly did: ActThatTells }

const isTask = (value: object): value is Task => 'asks' in value

const isAct = (value: object): value is ActThatTells => 'does' in value

export const taskOf = (row: Row): Task => Column.json(row, 'task', isTask)

/** The task that is told in a row with all the columns of its table. */
export const taskIn = (row: Row): TaskKept => ({
  id: Column.number(row, 'id'),
  task: taskOf(row),
  problem: Column.number(row, 'problem'),
  wentByItself: Column.number(row, 'by_itself') === 1,
  proven: Column.orNull(row, 'proven'),
  expected: Column.orNull(row, 'expected'),
  failed: Column.orNull(row, 'failed'),
})

/** All that a task tells, but for when its agent gave a sign of life. */
const withoutSigns = (task: Task): string =>
  JSON.stringify(task, (key, value: unknown) =>
    key === 'lastSign' || key === 'heard' ? undefined : value,
  )

/** What is on the queue or was, with all that was done to it. */
export const Tasks = {
  in: (sql: Sql) => ({
    put: (problem: number, wentByItself: boolean, now: number): void => {
      sql.run(
        `INSERT INTO tasks (problem, put, by_itself, task) VALUES (?, ?, ?, ?)`,
        problem,
        now,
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
      return row === undefined ? null : taskIn(row)
    },

    /** The repairs of which nobody knows yet whether they hold. */
    toJudge: (): TaskKept[] =>
      sql
        .run(
          `SELECT * FROM tasks INDEXED BY tasks_to_judge
          WHERE proven IS NULL AND failed IS NULL AND problem IS NOT NULL
            AND task ->> 'state' = 'repaired'`,
        )
        .map(taskIn),

    /** Puts what somebody reported on the queue. */
    putReport: (report: number, wentByItself: boolean, now: number): void => {
      sql.run(
        `INSERT INTO tasks (report, put, by_itself, task) VALUES (?, ?, ?, ?)`,
        report,
        now,
        wentByItself ? 1 : 0,
        JSON.stringify(Task.put('report', now)),
      )
    },

    /** The last task of a report that was not taken back. */
    ofReport: (report: number): Kept | null => {
      const [row] = sql.run(
        `SELECT id, task FROM tasks WHERE report = ? AND task ->> 'state' <> 'taken back'
        ORDER BY id DESC LIMIT 1`,
        report,
      )
      return row === undefined ? null : { id: Column.number(row, 'id'), task: taskOf(row) }
    },

    /** The task of every report that is on the queue, the first one first. */
    openReports: (): readonly { readonly report: number; readonly task: Task }[] =>
      sql
        .run(
          `SELECT report, task FROM tasks WHERE report IS NOT NULL
            AND task ->> 'state' IN ('waiting', 'in hand') ORDER BY id`,
        )
        .map((row) => ({ report: Column.number(row, 'report'), task: taskOf(row) })),

    /** Which reports of one reporter an agent has, or what they go with. */
    inHandOf: (reporter: string): ReadonlySet<number> =>
      new Set(
        sql
          .run(
            `SELECT number FROM reports WHERE reporter = ? AND (
              EXISTS (SELECT 1 FROM tasks
                WHERE report = coalesce(joined, number) AND task ->> 'state' = 'in hand')
              OR EXISTS (SELECT 1 FROM tasks
                WHERE tasks.problem = reports.problem AND task ->> 'state' = 'in hand'))`,
            reporter,
          )
          .map((row) => Column.number(row, 'number')),
      ),

    /** Puts a task on the queue that is about no problem, and gives its number. */
    putAtFact: (asks: Task['asks'], now: number): number =>
      Column.number(
        onlyRow(
          sql.run(
            `INSERT INTO tasks (put, by_itself, task) VALUES (?, 0, ?) RETURNING id`,
            now,
            JSON.stringify(Task.put(asks, now)),
          ),
        ),
        'id',
      ),

    /** Keeps how a task stands after an act, and the act too when it told something new. */
    done: ({ id, task: before }: Kept, act: Act, after: Task, now: number): void => {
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

    prove: ({ id }: TaskKept, expected: number, now: number): void => {
      sql.run(`UPDATE tasks SET proven = ?, expected = ? WHERE id = ?`, now, expected, id)
    },

    fail: ({ id }: TaskKept, now: number): void => {
      sql.run(`UPDATE tasks SET failed = ? WHERE id = ?`, now, id)
    },

    /** All that was done to a task, in its order. */
    actsOf: (id: number): ActKept[] =>
      sql
        .run(`SELECT at, act FROM acts WHERE task = ? ORDER BY nth`, id)
        .map((row) => ({ at: Column.number(row, 'at'), did: Column.json(row, 'act', isAct) })),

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
