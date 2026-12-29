import type { Batch } from '@reflex/messages'
import { Column, type Sql } from './sql.ts'

/** Which batches of lines came already: docs/specs/011-logs/logs.md, "Sent again". */
export const Batches = {
  in: (sql: Sql) => ({
    isTaken: ({ of, number }: Batch): boolean => {
      const [row] = sql.run(`SELECT number FROM batches WHERE sender = ?`, of)
      return row !== undefined && Column.number(row, 'number') >= number
    },

    take: ({ of, number }: Batch): void => {
      sql.run(
        `INSERT INTO batches (sender, number) VALUES (?, ?)
        ON CONFLICT DO UPDATE SET number = excluded.number`,
        of,
        number,
      )
    },
  }),
} as const
