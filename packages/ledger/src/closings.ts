import { MEASURED } from './measured-problems.ts'
import { Column, type Row, type Sql } from './sql.ts'

/** Why Reflex closed a problem: so many runs of newer versions went by without an error, in so long. */
export type RanWithout = { readonly runs: number; readonly during: number }

/** A problem is over: a person saw that, or Reflex counted it. */
export type Closing = {
  readonly at: number
  /** The first version without it by what Reflex counted, or the last one when a person closed it. */
  readonly version: string
  /** Null when a person closed it. */
  readonly byItself: RanWithout | null
  /** When it was open again, or null while it holds. */
  readonly ended: number | null
  /** Whether a person opened it, and no error came in spite of it. */
  readonly isOpened: boolean
}

const byItselfIn = (row: Row): RanWithout | null => {
  const runs = Column.orNull(row, 'runs')
  return runs === null ? null : { runs, during: Column.number(row, 'during') }
}

export const Closings = {
  in: (sql: Sql) => {
    const of = (problem: number): readonly Closing[] =>
      sql
        .run(
          `SELECT at, version, came_back, runs, during, opened FROM closings
          WHERE problem = ? ORDER BY at`,
          problem,
        )
        .map((row) => ({
          at: Column.number(row, 'at'),
          version: Column.text(row, 'version'),
          byItself: byItselfIn(row),
          ended: Column.orNull(row, 'came_back'),
          isOpened: Column.number(row, 'opened') === 1,
        }))

    return {
      of,

      /** The one that holds, or null. */
      current: (problem: number): Closing | null =>
        of(problem).find(({ ended }) => ended === null) ?? null,

      close: (
        problem: number,
        version: string,
        now: number,
        byItself: RanWithout | null = null,
      ): void => {
        sql.run(
          `INSERT INTO closings (problem, at, version, runs, during) VALUES (?, ?, ?, ?, ?)`,
          problem,
          now,
          version,
          byItself?.runs ?? null,
          byItself?.during ?? null,
        )
      },

      /** Takes back that of a person as if it never was, and remembers that a person did not agree with Reflex. */
      open: (problem: number, now: number): void => {
        sql.run(
          `DELETE FROM closings WHERE problem = ? AND came_back IS NULL AND runs IS NULL`,
          problem,
        )
        sql.run(
          `UPDATE closings SET came_back = ?, opened = 1 WHERE problem = ? AND came_back IS NULL`,
          now,
          problem,
        )
      },

      /**
       * The problems that Reflex may close by itself: those with errors that are still kept, but for
       * what is closed or only counted, and for what a person opened again.
       */
      mayClose: (since: number): number[] =>
        sql
          .run(
            `SELECT number FROM problems WHERE only_counted IS NULL AND place <> '${MEASURED}'
              AND EXISTS (SELECT 1 FROM errors WHERE problem = number AND began >= ?)
              AND NOT EXISTS (SELECT 1 FROM closings
                WHERE problem = number AND (came_back IS NULL OR opened = 1))
            ORDER BY number`,
            since,
          )
          .map((row) => Column.number(row, 'number')),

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
