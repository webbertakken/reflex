import type { Day, ProjectEvent } from '@reflex/counting'
import { Column, type Sql } from './sql.ts'

const HOUR = 3_600_000
const HOURS = 24

const keyOf = ([category, action, type = '']: ProjectEvent): string =>
  JSON.stringify([category, action, type])

const IS_AMONG = `json_array(category, action, type) IN (SELECT value FROM json_each(?1))`

/** How often some events came. What tests did is not in it. */
export const EventsLately = {
  in: (sql: Sql) => ({
    /** On each day from this one on. */
    since: (from: Day, events: readonly ProjectEvent[]): ReadonlyMap<Day, number> =>
      new Map(
        sql
          .run(
            `SELECT day, sum(person + pipeline + agent) AS count FROM events
            WHERE day >= ?2 AND ${IS_AMONG} GROUP BY day`,
            JSON.stringify(events.map(keyOf)),
            from,
          )
          .map((row) => [Column.number(row, 'day'), Column.number(row, 'count')]),
      ),

    /** Each of them on a day, in the hours of it that the 24 hours until now have. */
    laterOn: (day: Day, now: number, events: readonly ProjectEvent[]): readonly number[] => {
      const counts = new Map(
        sql
          .run(
            `SELECT json_array(category, action, type) AS event,
              day_before.count - coalesce(earlier.count, 0) AS count FROM
              (SELECT category, action, type, person + pipeline + agent AS count FROM events
                WHERE day = ?2 AND ${IS_AMONG}) AS day_before
            JOIN (SELECT category, action, type, min(hour), person + pipeline + agent AS count
              FROM earlier WHERE day = ?2 AND hour >= ?3 GROUP BY category, action, type) AS earlier
            USING (category, action, type)`,
            JSON.stringify(events.map(keyOf)),
            day,
            (Math.floor(now / HOUR) % HOURS) + 1,
          )
          .map((row) => [Column.text(row, 'event'), Column.number(row, 'count')]),
      )
      return events.map((event) => counts.get(keyOf(event)) ?? 0)
    },

    /** Each of them on a day so far. */
    on: (day: Day, events: readonly ProjectEvent[]): readonly number[] => {
      const counts = new Map(
        sql
          .run(
            `SELECT json_array(category, action, type) AS event,
              person + pipeline + agent AS count FROM events WHERE day = ?2 AND ${IS_AMONG}`,
            JSON.stringify(events.map(keyOf)),
            day,
          )
          .map((row) => [Column.text(row, 'event'), Column.number(row, 'count')]),
      )
      return events.map((event) => counts.get(keyOf(event)) ?? 0)
    },
  }),
} as const
