import type { Day, ProductEvent } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { byCause, countsIn, type ByCause } from './runs.ts'
import { Column, type Sql } from './sql.ts'

/** How often an event happened on one day. */
export type EventsOfDay = ByCause & { readonly day: Day; readonly event: ProductEvent }

export const Events = {
  in: (sql: Sql) => ({
    /** Adds events to the counts of a day: one row for each that differs, however many came. */
    add: (events: readonly ProductEvent[], cause: Cause, day: Day): void => {
      if (events.length === 0) return

      sql.run(
        `INSERT INTO events (day, category, action, type, person, pipeline, agent, test)
        SELECT ?1, value ->> 0, value ->> 1, coalesce(value ->> 2, ''),
          count(*) * ?3, count(*) * ?4, count(*) * ?5, count(*) * ?6
        FROM json_each(?2)
        GROUP BY 2, 3, 4
        ON CONFLICT DO UPDATE SET person = person + excluded.person,
          pipeline = pipeline + excluded.pipeline, agent = agent + excluded.agent,
          test = test + excluded.test`,
        day,
        JSON.stringify(events),
        ...byCause(cause, 1),
      )
    },

    /** The events from the one day up to and with the other. */
    during: ({ from, to }: { readonly from: Day; readonly to: Day }): EventsOfDay[] =>
      sql
        .run(
          `SELECT * FROM events WHERE day BETWEEN ? AND ? ORDER BY day, category, action, type`,
          from,
          to,
        )
        .map((row) => {
          const type = Column.text(row, 'type')
          const event = [Column.text(row, 'category'), Column.text(row, 'action')] as const
          return {
            day: Column.number(row, 'day'),
            event: type === '' ? event : [...event, type],
            ...countsIn(row),
          }
        }),
  }),
} as const
