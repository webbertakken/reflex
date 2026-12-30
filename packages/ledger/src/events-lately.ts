import { Day, type ProjectEvent } from '@reflex/counting'
import { Column, type Sql } from './sql.ts'

const HOUR = 3_600_000
const HOURS = 24

const keyOf = ([category, action, type = '']: ProjectEvent): string =>
  JSON.stringify([category, action, type])

const IS_AMONG = `json_array(category, action, type) IN (SELECT value FROM json_each(?1))`

/** About the same time is within so many hours of the clock (default). */
const ABOUT = 1

/** How often some events came. What tests did is not in it. */
export const EventsLately = {
  in: (sql: Sql) => ({
    /** On how many days from this one on any of them came at about the time of day of the last one. */
    onTime: (from: Day, events: readonly ProjectEvent[]): number => {
      const came = sql
        .run(
          `SELECT DISTINCT day, hour FROM earlier WHERE day >= ?2 AND ${IS_AMONG}
          ORDER BY day DESC, hour DESC`,
          JSON.stringify(events.map(keyOf)),
          from,
        )
        .map((row) => ({ day: Column.number(row, 'day'), hour: Column.number(row, 'hour') }))
      const [last] = came
      if (last === undefined) return 0
      const apart = (hour: number): number => Math.abs(hour - last.hour)
      return new Set(
        came
          .filter(({ hour }) => Math.min(apart(hour), HOURS - apart(hour)) <= ABOUT)
          .map(({ day }) => day),
      ).size
    },

    /** Each of them on every day from this one on, or none of a day without any. */
    since: (from: Day, events: readonly ProjectEvent[]): ReadonlyMap<Day, readonly number[]> => {
      const rows = sql
        .run(
          `SELECT day, json_array(category, action, type) AS event, person + pipeline + agent AS count
          FROM events WHERE day >= ?2 AND ${IS_AMONG}`,
          JSON.stringify(events.map(keyOf)),
          from,
        )
        .map((row) => ({
          day: Column.number(row, 'day'),
          event: Column.text(row, 'event'),
          count: Column.number(row, 'count'),
        }))
      return new Map(
        [...Map.groupBy(rows, ({ day }) => day)].map(([day, its]) => {
          const counts = new Map(its.map(({ event, count }) => [event, count]))
          return [day, events.map((event) => counts.get(keyOf(event)) ?? 0)]
        }),
      )
    },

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

    /** All of them together in each of 24 hours, of which this is the first. */
    inHours: (from: number, events: readonly ProjectEvent[]): readonly number[] => {
      const first = Math.floor(from / HOUR)
      const counts = new Map(
        sql
          .run(
            `SELECT nth, sum(count) AS count FROM (
              SELECT day * ${HOURS} + hour - ?3 AS nth,
                lead(earlier.person + earlier.pipeline + earlier.agent, 1,
                  events.person + events.pipeline + events.agent) OVER its
                  - (earlier.person + earlier.pipeline + earlier.agent) AS count
              FROM earlier JOIN events USING (day, category, action, type)
              WHERE day >= ?2 AND ${IS_AMONG}
              WINDOW its AS (PARTITION BY day, category, action, type ORDER BY hour))
            WHERE nth BETWEEN 0 AND ${HOURS - 1} GROUP BY nth`,
            JSON.stringify(events.map(keyOf)),
            Math.floor(first / HOURS),
            first,
          )
          .map((row) => [Column.number(row, 'nth'), Column.number(row, 'count')]),
      )
      return Array.from({ length: HOURS }, (_, nth) => counts.get(nth) ?? 0)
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

  /** How often each came since this hour of yesterday, and how many of those came today. */
  inADay: (sql: Sql, now: number, events: readonly ProjectEvent[]) => {
    const { laterOn, on } = EventsLately.in(sql)
    const today = Day.of(new Date(now))
    const [late, early] = [laterOn(today - 1, now, events), on(today, events)]
    return new Map(
      events.map((one, nth) => {
        const since = Number(early[nth])
        return [one, { count: Number(late[nth]) + since, since }]
      }),
    )
  },
} as const
