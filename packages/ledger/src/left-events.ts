import type { ProjectEvent } from '@reflex/counting'
import { Column, type Sql } from './sql.ts'

/** Somebody said that something bad is known, and may stay as it is. */
export type LeftEvent = {
  readonly at: number
  /** How often it came in the 24 hours until then. */
  readonly count: number
}

/** What somebody left as it is, of what the makers call bad: docs/specs/008-tasks/tasks.md, "Something bad". */
export const LeftEvents = {
  in: (sql: Sql) => ({
    of: (event: ProjectEvent): LeftEvent | null => {
      const [row] = sql.run(
        `SELECT at, count FROM left_events WHERE event = ?`,
        JSON.stringify(event),
      )
      return row === undefined
        ? null
        : { at: Column.number(row, 'at'), count: Column.number(row, 'count') }
    },

    leave: (event: ProjectEvent, { at, count }: LeftEvent): void => {
      sql.run(
        `INSERT INTO left_events (event, at, count) VALUES (?, ?, ?)
        ON CONFLICT DO UPDATE SET at = excluded.at, count = excluded.count`,
        JSON.stringify(event),
        at,
        count,
      )
    },

    askAgain: (event: ProjectEvent): void => {
      sql.run(`DELETE FROM left_events WHERE event = ?`, JSON.stringify(event))
    },
  }),
} as const
