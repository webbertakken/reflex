import { ByEvent, Course, Day, ProjectEvent, type EventList } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { FormerWords } from './former-words.ts'
import { KnownEvents } from './known-events.ts'
import type { YearTold } from './people-came.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

const HOURS = 24
const HOUR = 3_600_000

const DAYS = Course.days

/** The longest time that is held against the one before it, which began and ends so many days earlier. */
const LONGEST = 30

/** Whose doing counts: a test does things on purpose. */
type Doer = Exclude<Cause, 'test'>

/** Something for each of those who do things. */
type ByDoer<Counted> = { readonly [doer in Doer]: Counted }

/** How often an event happened in the last year, by who did it, but for a test, and by when it could be told. */
export type EventByDay = {
  readonly event: ProjectEvent
  readonly by: ByDoer<Course>
  /** Null where nobody wrote that down. */
  readonly knownSince: number | null
  /** When it left the vocabulary, or null of what it has. */
  readonly leftAt: number | null
}

const forEachDoer = <Counted>(counted: (doer: Doer) => Counted): ByDoer<Counted> => ({
  person: counted('person'),
  pipeline: counted('pipeline'),
  agent: counted('agent'),
})

const countsIn = (row: Row): ByDoer<number> => forEachDoer((doer) => Column.number(row, doer))

const eventIn = (row: Row): ProjectEvent => {
  const [category, action, type] = [
    Column.text(row, 'category'),
    Column.text(row, 'action'),
    Column.text(row, 'type'),
  ]
  return type === '' ? [category, action] : [category, action, type]
}

/** What one of them did in each hour, or none when that was nothing. */
const hoursOf = (
  each: readonly { readonly nth: number; readonly by: ByDoer<number> }[],
  doer: Doer,
): readonly number[] => {
  const its = new Map(each.map(({ nth, by }) => [nth, by[doer]]))
  return each.some(({ by }) => by[doer] > 0)
    ? Array.from({ length: Course.hours + 1 }, (_, nth) => its.get(nth) ?? 0)
    : []
}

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
        `INSERT INTO earlier (day, category, action, type, hour, person, pipeline, agent)
        SELECT ?1, told.category, told.action, told.type, ?2,
          coalesce(person, 0), coalesce(pipeline, 0), coalesce(agent, 0)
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

    /**
     * From which hour on it is known at which hour everything of late came, or null when it always was.
     * An event of which no hour is known came before the first hour that was kept, when that is of the same day.
     * On any other day nobody knows when it came until its own first hour, or not at all.
     */
    hoursKeptSince: (now: number): number | null => {
      const last = onlyRow(
        sql.run(
          `SELECT max(CASE WHEN day = kept.hour / ${HOURS} THEN kept.hour
          ELSE coalesce(first.hour, ${HOURS}) + day * ${HOURS} END) AS hour FROM events
        CROSS JOIN (SELECT min(day * ${HOURS} + hour) AS hour FROM earlier) AS kept
        LEFT JOIN (SELECT day, category, action, type, min(hour) AS hour, person + pipeline + agent AS came
          FROM earlier WHERE day >= ?1 GROUP BY day, category, action, type) AS first
          USING (day, category, action, type)
        WHERE day >= ?1 AND person + pipeline + agent > 0 AND (first.hour IS NULL OR came > 0)`,
          Day.of(new Date(now - Course.hours * HOUR)),
        ),
      )
      const hour = Column.orNull(last, 'hour')
      return hour === null ? null : hour * HOUR
    },

    /** The hour in which the first event of all came, or the day of it once its hours are forgotten. */
    began: (): number | null => {
      const [first] = sql.run(
        `SELECT day, coalesce((SELECT min(hour) FROM earlier WHERE earlier.day = events.day), 0) AS hour
        FROM events WHERE person + pipeline + agent > 0 ORDER BY day LIMIT 1`,
      )
      return first === undefined
        ? null
        : Day.begins(Column.number(first, 'day')) + Column.number(first, 'hour') * HOUR
    },

    /**
     * Every event that happened in the last year, in the order of the vocabulary: by the day of
     * late, and the year by its weeks or in one number.
     */
    of: (now: number, year: YearTold): readonly EventByDay[] => {
      const today = Day.of(new Date(now))
      const first = today - DAYS + 1
      const counted = new Map<string, Map<number, ByDoer<number>>>()
      const rows = sql.run(
        `SELECT day, json_array(category, action, type) AS event, person, pipeline, agent
        FROM events WHERE day >= ? AND day <= ? AND person + pipeline + agent > 0`,
        first,
        today,
      )
      for (const row of rows) {
        const event = Column.text(row, 'event')
        const its = counted.get(event) ?? new Map<number, ByDoer<number>>()
        counted.set(event, its.set(Column.number(row, 'day'), countsIn(row)))
      }

      /** What came on that day before this hour, of each event that came at this hour or later. */
      const earlierOn = (ago: number): ReadonlyMap<string, ByDoer<number>> =>
        new Map(
          sql
            .run(
              `SELECT json_array(category, action, type) AS event, min(hour), person, pipeline, agent
              FROM earlier WHERE day = ? AND hour >= ? GROUP BY category, action, type`,
              today - ago,
              Math.floor(now / HOUR) % HOURS,
            )
            .map((row) => [Column.text(row, 'event'), countsIn(row)]),
        )
      const weeks = year === 'by the week' ? Course.weeks : 1
      const daysInYear = 7 * Course.weeks
      const inYear = ByEvent.of(
        sql.run(
          `SELECT category, action, type, CAST((?1 - day) / ?2 AS INTEGER) AS ago,
            sum(person) AS person, sum(pipeline) AS pipeline, sum(agent) AS agent
          FROM events WHERE day > ?1 - ?3 AND day <= ?1 AND person + pipeline + agent > 0
          GROUP BY category, action, type, ago`,
          today,
          daysInYear / weeks,
          daysInYear,
        ),
        (row) => [eventIn(row)],
      )
      const running = Math.floor(now / HOUR)
      const inHours = new Map<string, { readonly nth: number; readonly by: ByDoer<number> }[]>()
      for (const row of sql.run(
        `SELECT * FROM (SELECT json_array(category, action, type) AS event,
          day * ${HOURS} + hour - ?1 AS nth,
          lead(earlier.person, 1, events.person) OVER its - earlier.person AS person,
          lead(earlier.pipeline, 1, events.pipeline) OVER its - earlier.pipeline AS pipeline,
          lead(earlier.agent, 1, events.agent) OVER its - earlier.agent AS agent
        FROM earlier JOIN events USING (day, category, action, type)
        WHERE day BETWEEN ?2 AND ?3
        WINDOW its AS (PARTITION BY day, category, action, type ORDER BY hour))
        WHERE nth BETWEEN 0 AND ${Course.hours}`,
        running - Course.hours,
        Day.of(new Date(now - Course.hours * HOUR)),
        today,
      )) {
        const event = Column.text(row, 'event')
        inHours.set(event, [
          ...(inHours.get(event) ?? []),
          { nth: Column.number(row, 'nth'), by: countsIn(row) },
        ])
      }
      const until = { 0: earlierOn(0), 1: earlierOn(1), 7: earlierOn(7), 30: earlierOn(LONGEST) }

      const came = ProjectEvent.all(list).filter((event) => inYear.at(event).length > 0)
      const [known, gone] = [KnownEvents.in(sql).since(came), FormerWords.in(sql).eventsGone()]

      // Of most events two of the three did nothing, and one nothing for all goes to the page only once.
      const nothing: Course = {
        days: Array.from({ length: DAYS }, () => 0),
        untilHour: { 0: 0, 1: 0, 7: 0, 30: 0 },
        hours: [],
        year: Array.from({ length: weeks }, () => 0),
      }

      return came.map((event) => {
        const [category, action, type = ''] = event
        const key = JSON.stringify([category, action, type])
        const its = counted.get(key)
        const itsYear = new Map(
          inYear.at(event).map((row) => [Column.number(row, 'ago'), countsIn(row)]),
        )

        const at = (ago: keyof typeof until, doer: Doer): number =>
          (until[ago].get(key) ?? its?.get(today - ago))?.[doer] ?? 0
        const courseOf = (doer: Doer): Course => ({
          days: Array.from({ length: DAYS }, (_, nth) => its?.get(first + nth)?.[doer] ?? 0),
          untilHour: { 0: at(0, doer), 1: at(1, doer), 7: at(7, doer), 30: at(30, doer) },
          hours: hoursOf(inHours.get(key) ?? [], doer),
          year: Array.from(
            { length: weeks },
            (_, nth) => itsYear.get(weeks - 1 - nth)?.[doer] ?? 0,
          ),
        })
        const did = [...itsYear.values()]
        const by = forEachDoer((doer) =>
          did.some((counts) => counts[doer] > 0) ? courseOf(doer) : nothing,
        )
        const words = JSON.stringify(event)
        return { event, by, knownSince: known.get(words) ?? null, leftAt: gone.get(words) ?? null }
      })
    },
  }),
} as const
