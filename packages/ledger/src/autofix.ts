import { Column, onlyRow, type Sql } from './sql.ts'

const DAY = 86_400_000
const MONTH = 30 * DAY

/** Anybody can send an error, so no more than this go by themselves in a day; the others follow (default). */
const MOST_IN_A_DAY = 30

export type AutofixTurn = 'on' | 'off'

/** Whether each problem of a project goes to an agent by itself: docs/specs/008-tasks/tasks.md, "Autofix". */
export type AutofixNow = {
  /** Null while it is off. */
  readonly since: number | null
  /** How many problems it would send, or sends once there is room. */
  readonly open: number
  /** How many may go in 24 hours, and whether as many went. */
  readonly most: number
  readonly isFull: boolean
}

export const Autofix = {
  mostInADay: MOST_IN_A_DAY,

  in: (sql: Sql) => ({
    since: (): number | null =>
      Column.orNull(onlyRow(sql.run(`SELECT autofix FROM about`)), 'autofix'),

    turn: (turn: AutofixTurn, now: number): void => {
      if (turn === 'on') sql.run(`UPDATE about SET autofix = coalesce(autofix, ?)`, now)
      else sql.run(`UPDATE about SET autofix = NULL`)
    },

    /** How many more may go by themselves now. */
    room: (now: number): number => {
      const row = onlyRow(
        sql.run(
          `SELECT count(*) AS went FROM tasks
          WHERE by_itself = 1 AND (problem IS NOT NULL OR report IS NOT NULL) AND put > ?`,
          now - DAY,
        ),
      )
      return Math.max(0, MOST_IN_A_DAY - Column.number(row, 'went'))
    },

    /** The problems that somebody met lately and nobody ever decided about, the oldest first. */
    undecided: (now: number): number[] =>
      sql
        .run(
          `SELECT number FROM problems WHERE only_counted IS NULL
            AND NOT EXISTS (SELECT 1 FROM tasks WHERE problem = number)
            -- What Reflex closed by itself is as nobody ever decided about it, once it came back.
            AND NOT EXISTS (SELECT 1 FROM closings WHERE problem = number
              AND (runs IS NULL OR came_back IS NULL OR opened = 1))
            AND (place = 'measured'
              OR EXISTS (SELECT 1 FROM errors WHERE problem = number AND began >= ?))
          ORDER BY first, number`,
          now - MONTH,
        )
        .map((row) => Column.number(row, 'number')),
  }),
} as const
