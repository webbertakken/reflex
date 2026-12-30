import { Column, type Sql } from './sql.ts'

/** A person saw that a problem is over, and closed it. */
export type Closing = {
  readonly at: number
  /** The last version at that time. */
  readonly version: string
  /** When an error of that version, or of a later one, came in spite of it. */
  readonly cameBack: number | null
}

export const Closings = {
  in: (sql: Sql) => {
    const of = (problem: number): readonly Closing[] =>
      sql
        .run(`SELECT at, version, came_back FROM closings WHERE problem = ? ORDER BY at`, problem)
        .map((row) => ({
          at: Column.number(row, 'at'),
          version: Column.text(row, 'version'),
          cameBack: Column.orNull(row, 'came_back'),
        }))

    return {
      of,

      /** The one that holds, or null. */
      current: (problem: number): Closing | null =>
        of(problem).find(({ cameBack }) => cameBack === null) ?? null,

      close: (problem: number, version: string, now: number): void => {
        sql.run(
          `INSERT INTO closings (problem, at, version) VALUES (?, ?, ?)`,
          problem,
          now,
          version,
        )
      },

      /** Takes back the one that holds, as if it never was. */
      open: (problem: number): void => {
        sql.run(`DELETE FROM closings WHERE problem = ? AND came_back IS NULL`, problem)
      },

      cameBack: (problem: number, now: number): void => {
        sql.run(
          `UPDATE closings SET came_back = ? WHERE problem = ? AND came_back IS NULL`,
          now,
          problem,
        )
      },
    }
  },
} as const
