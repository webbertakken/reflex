import { type Day, type VisitorWord } from '@reflex/counting'
import type { ToldVisit } from '@reflex/messages'
import { Column, type Sql } from './sql.ts'

/** From one day up to another. */
type Span = { readonly from: Day; readonly to: Day }

/** The visitors of a project, by the words that their visits told. */
export const Visitors = {
  in: (sql: Sql) => ({
    add: ({ day, tells }: ToldVisit): void => {
      sql.run(
        `INSERT INTO visitors (day, word, told) SELECT ?1, value, 1 FROM json_each(?2) WHERE true
        ON CONFLICT DO UPDATE SET told = told + 1`,
        day,
        JSON.stringify(tells),
      )
    },

    /** How many visitors told a word from one day up to another. */
    during: ({ from, to }: Span): ((word: VisitorWord) => number) => {
      const rows = sql.run(
        `SELECT word, sum(told) AS told FROM visitors WHERE day >= ? AND day < ? GROUP BY word`,
        from,
        to,
      )
      const told = new Map(
        rows.map((row) => [Column.text(row, 'word'), Column.number(row, 'told')]),
      )

      return (word) => told.get(word) ?? 0
    },

    /** How many different ones came on each day from one up to another: each told one kind of its day. */
    eachDay: ({ from, to }: Span): ReadonlyMap<Day, number> =>
      new Map(
        sql
          .run(
            `SELECT day, sum(told) AS came FROM visitors WHERE day >= ? AND day < ?
              AND word IN ('Day.New', 'Day.Returning', 'Day.Regained') GROUP BY day`,
            from,
            to,
          )
          .map((row) => [Column.number(row, 'day'), Column.number(row, 'came')]),
      ),
  }),
} as const
