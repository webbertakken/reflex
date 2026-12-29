import { Day, ProjectEvent, type EventList } from '@reflex/counting'
import { Column, type Sql } from './sql.ts'

const HOURS = 24
const HOUR = 3_600_000

/** Twice 30 days, so that the last 30 can be held against those before them. */
const DAYS = 60

/** The longest time that is held against the one before it, which began and ends so many days earlier. */
const LONGEST = 30

/** How often an event happened on each day, whoever did it, but for a test. */
export type EventByDay = {
  readonly event: ProjectEvent
  /** On each of the last 60 days in UTC, of which the last one is running. */
  readonly days: readonly number[]
  /**
   * On the day so many days ago, until the hour that began last. So what a day brought yet is never
   * held against a whole one.
   */
  readonly untilHour: Readonly<Record<0 | 1 | 7 | 30, number>>
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** What each day brought of each event with this list of them. */
export const DailyEvents = {
  in: (sql: Sql, list: EventList) => ({
    /**
     * Notes how often each of these happened today before this hour, unless that is known. It comes
     * before they are counted, and costs one row an hour for each that differs.
     */
    note: (events: readonly ProjectEvent[], now: number): void => {
      if (events.length === 0) return

      const day = Day.of(new Date(now))
      sql.run(`DELETE FROM earlier WHERE day < ?`, day - LONGEST)
      sql.run(
        `INSERT INTO earlier (day, category, action, type, hour, came)
        SELECT ?1, told.category, told.action, told.type, ?2, coalesce(person + pipeline + agent, 0)
        FROM (SELECT DISTINCT value ->> '$[0]' AS category, value ->> '$[1]' AS action,
          coalesce(value ->> '$[2]', '') AS type FROM json_each(?3)) AS told
        LEFT JOIN events ON events.day = ?1 AND events.category = told.category
          AND events.action = told.action AND events.type = told.type
        WHERE true ON CONFLICT DO NOTHING`,
        day,
        Math.floor(now / HOUR) % HOURS,
        JSON.stringify(events),
      )
    },

    /** Every event that happened in the last 60 days, in the order of the vocabulary. */
    of: (now: number): readonly EventByDay[] => {
      const today = Day.of(new Date(now))
      const first = today - DAYS + 1
      const counted = new Map<string, Map<number, number>>()
      const rows = sql.run(
        `SELECT day, json_array(category, action, type) AS event, person + pipeline + agent AS came
        FROM events WHERE day >= ? AND day <= ?`,
        first,
        today,
      )
      for (const row of rows) {
        const event = Column.text(row, 'event')
        const its = counted.get(event) ?? new Map<number, number>()
        counted.set(event, its.set(Column.number(row, 'day'), Column.number(row, 'came')))
      }

      /** What came on that day before this hour, of each event that came at this hour or later. */
      const earlierOn = (ago: number): ReadonlyMap<string, number> =>
        new Map(
          sql
            .run(
              `SELECT json_array(category, action, type) AS event, min(hour), came
              FROM earlier WHERE day = ? AND hour >= ? GROUP BY category, action, type`,
              today - ago,
              Math.floor(now / HOUR) % HOURS,
            )
            .map((row) => [Column.text(row, 'event'), Column.number(row, 'came')]),
        )
      const until = { 0: earlierOn(0), 1: earlierOn(1), 7: earlierOn(7), 30: earlierOn(LONGEST) }

      return ProjectEvent.all(list).flatMap((event) => {
        const [category, action, type = ''] = event
        const key = JSON.stringify([category, action, type])
        const its = counted.get(key)
        const days = Array.from({ length: DAYS }, (_, nth) => its?.get(first + nth) ?? 0)
        if (sumOf(days) === 0) return []

        const at = (ago: keyof typeof until): number =>
          until[ago].get(key) ?? its?.get(today - ago) ?? 0
        return [{ event, days, untilHour: { 0: at(0), 1: at(1), 7: at(7), 30: at(30) } }]
      })
    },
  }),
} as const
