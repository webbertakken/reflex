import { ByEvent, Course, Day, ProjectEvent, type EventList } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { FormerWords } from './former-words.ts'
import { KnownEvents } from './known-events.ts'
import type { YearTold } from './people-came.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

const HOURS = 24
const HOUR = 3_600_000

const DAYS = Course.days

const DAYS_IN_YEAR = 7 * Course.weeks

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

/** What they did in one of several hours, days or weeks, of which the first one is 0. */
type DoneIn = { readonly nth: number; readonly by: ByDoer<number> }

type Counts = readonly [nth: number, person: number, pipeline: number, agent: number]

/** An event with what each of its days or hours brought. So it is one row, and not one for each of those. */
const EACH = `json_group_array(json_array(nth, person, pipeline, agent)) AS each`

const areCounts = (value: object): value is readonly Counts[] => Array.isArray(value)

const eachIn = (row: Row): readonly DoneIn[] =>
  Column.json(row, 'each', areCounts).map(([nth, person, pipeline, agent]) => ({
    nth,
    by: { person, pipeline, agent },
  }))

const lineOf = (many: number, each: readonly DoneIn[], doer: Doer): readonly number[] =>
  Course.line(
    many,
    each.map(({ nth, by }) => [nth, by[doer]]),
  )

const didAny = (each: readonly DoneIn[], doer: Doer): boolean => each.some(({ by }) => by[doer] > 0)

const eventIn = (row: Row): ProjectEvent => {
  const [category, action, type] = [
    Column.text(row, 'category'),
    Column.text(row, 'action'),
    Column.text(row, 'type'),
  ]
  return type === '' ? [category, action] : [category, action, type]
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
      const weeks = year === 'by the week' ? Course.weeks : 1
      const daysInOne = DAYS_IN_YEAR / weeks
      const lately = sql
        .run(
          `SELECT category, action, type, ${EACH}
          FROM (SELECT *, day - ?1 AS nth FROM events
            WHERE day BETWEEN ?1 AND ?2 AND person + pipeline + agent > 0)
          GROUP BY category, action, type`,
          first,
          today,
        )
        .map((row) => {
          const days = eachIn(row)
          const ofYear = days.map(({ nth, by }) => ({
            nth: weeks - 1 - Math.floor((DAYS - 1 - nth) / daysInOne),
            by,
          }))
          return { event: eventIn(row), days, ofYear }
        })
      /** What came in the rest of the year, of which no day is told by itself. */
      const before = sql
        .run(
          `SELECT category, action, type, ?4 - 1 - CAST((?1 - day) / ?3 AS INTEGER) AS nth,
            sum(person) AS person, sum(pipeline) AS pipeline, sum(agent) AS agent
          FROM events WHERE day > ?1 - ${DAYS_IN_YEAR} AND day < ?2 AND person + pipeline + agent > 0
          GROUP BY category, action, type, nth`,
          today,
          first,
          daysInOne,
          weeks,
        )
        .map((row) => {
          const ofYear = [{ nth: Column.number(row, 'nth'), by: countsIn(row) }]
          return { event: eventIn(row), days: [], ofYear }
        })
      const inYear = ByEvent.of([...lately, ...before], ({ event }) => [event])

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
      const until = { 0: earlierOn(0), 1: earlierOn(1), 7: earlierOn(7), 30: earlierOn(LONGEST) }

      const inHours = new Map(
        sql
          .run(
            `SELECT event, ${EACH} FROM (SELECT json_array(category, action, type) AS event,
              day * ${HOURS} + hour - ?1 AS nth,
              lead(earlier.person, 1, events.person) OVER its - earlier.person AS person,
              lead(earlier.pipeline, 1, events.pipeline) OVER its - earlier.pipeline AS pipeline,
              lead(earlier.agent, 1, events.agent) OVER its - earlier.agent AS agent
            FROM earlier JOIN events USING (day, category, action, type)
            WHERE day BETWEEN ?2 AND ?3
            WINDOW its AS (PARTITION BY day, category, action, type ORDER BY hour))
            WHERE nth BETWEEN 0 AND ${Course.hours} GROUP BY event`,
            Math.floor(now / HOUR) - Course.hours,
            Day.of(new Date(now - Course.hours * HOUR)),
            today,
          )
          .map((row) => [Column.text(row, 'event'), eachIn(row)]),
      )

      const came = ProjectEvent.all(list).filter((event) => inYear.at(event).length > 0)
      const [known, gone] = [KnownEvents.in(sql).since(came), FormerWords.in(sql).eventsGone()]

      // Of most events two of the three did nothing, and one nothing for all goes to the page only once.
      const nothing: Course = {
        days: Course.line(DAYS, []),
        untilHour: { 0: 0, 1: 0, 7: 0, 30: 0 },
        hours: [],
        year: Course.line(weeks, []),
      }

      return came.map((event) => {
        const [category, action, type = ''] = event
        const key = JSON.stringify([category, action, type])
        const its = inYear.at(event)
        const ofYear = its.flatMap((one) => one.ofYear)
        const daysOf = its.flatMap((one) => one.days)
        const hours = inHours.get(key) ?? []

        const courseOf = (doer: Doer): Course => {
          const days = lineOf(DAYS, daysOf, doer)
          const at = (ago: keyof typeof until): number =>
            until[ago].get(key)?.[doer] ?? Number(days[DAYS - 1 - ago])
          return {
            days,
            untilHour: { 0: at(0), 1: at(1), 7: at(7), 30: at(30) },
            hours: didAny(hours, doer) ? lineOf(Course.hours + 1, hours, doer) : [],
            year: lineOf(weeks, ofYear, doer),
          }
        }
        const by = forEachDoer((doer) => (didAny(ofYear, doer) ? courseOf(doer) : nothing))
        const words = JSON.stringify(event)
        return { event, by, knownSince: known.get(words) ?? null, leftAt: gone.get(words) ?? null }
      })
    },
  }),
} as const
