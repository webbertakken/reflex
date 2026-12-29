import { Level } from '@reflex/lines'
import { Column, type Sql } from './sql.ts'

/** How many lines of a source are kept a day. The last tenth of them is for warnings and errors. */
const MOST = 200_000
const MOST_OF_THE_REST = MOST * 0.9

const DAY = 86_400_000

type Line = { readonly at: number; readonly source: number; readonly level: Level }

/** Counts what a source has over its most: docs/specs/011-logs/logs.md, "What is not kept". */
export const NotKept = {
  in: (sql: Sql) => {
    const keptOf = (day: number, source: number): number => {
      const [row] = sql.run(`SELECT kept FROM not_kept WHERE day = ? AND source = ?`, day, source)
      return row === undefined ? 0 : Column.number(row, 'kept')
    }

    return {
      /** Gives those that there is room for in the order in which they stand, and counts the others. */
      leaveOut: <One extends Line>(lines: readonly One[]): readonly One[] => {
        const kept = new Set<One>()
        const bySource = Map.groupBy(lines, ({ at, source }) => `${Math.floor(at / DAY)},${source}`)
        for (const [key, ofSource] of bySource) {
          const [day = 0, source = 0] = key.split(',').map(Number)
          const others = kept.size
          const before = keptOf(day, source)
          for (const line of ofSource) {
            const most = Level.isGrave(line.level) ? MOST : MOST_OF_THE_REST
            if (before + kept.size - others < most) kept.add(line)
          }
          const many = kept.size - others
          sql.run(
            `INSERT INTO not_kept (day, source, kept, lines) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE
            SET kept = kept + excluded.kept, lines = lines + excluded.lines`,
            day,
            source,
            many,
            ofSource.length - many,
          )
        }
        return lines.filter((line) => kept.has(line))
      },

      /** How many lines were left out, from one day to another. */
      since: (from: number, to: number) =>
        sql
          .run(
            `SELECT day, source, lines FROM not_kept WHERE day >= ? AND day <= ? AND lines > 0
            ORDER BY day, source`,
            from,
            to,
          )
          .map((row) => ({
            day: Column.number(row, 'day'),
            source: Column.number(row, 'source'),
            lines: Column.number(row, 'lines'),
          })),

      forget: (until: number): void => {
        sql.run(`DELETE FROM not_kept WHERE day < ?`, until)
      },
    }
  },
} as const
