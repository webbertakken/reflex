import { Period, ProjectEvent, type Day, type EventList, type OfVisit } from '@reflex/counting'
import type { Cause, Message } from '@reflex/messages'
import { byCause, countsIn, type ByCause } from './runs.ts'
import type { Sql } from './sql.ts'
import { hasAll } from './words.ts'

/** How often an event happened in each of some times, whoever did it, but for a test. */
export type EventCounted = { readonly event: ProjectEvent; readonly counts: readonly number[] }

/** What happened in the last two times that are whole, the newest first. */
export type EventsLately = {
  readonly periods: readonly Period[]
  /** How many different events happened. */
  readonly all: number
  /** The most frequent of them. */
  readonly first: readonly EventCounted[]
}

/** Each kind of event apart, so that many pages never hide what else happened. */
export type HappenedLately = {
  /** In the order of the vocabulary, as the parts are. */
  readonly events: EventsLately
  readonly parts: EventsLately
  /** The most visited first. */
  readonly pages: EventsLately
}

export type EventFound = {
  readonly event: ProjectEvent
  readonly period: Period
  readonly count: number
}

const NEVER: ByCause = { person: 0, pipeline: 0, agent: 0, test: 0 }

const keyOf = (event: ProjectEvent): string => JSON.stringify(event)

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** How often something was done, whoever did it. A test does things on purpose. */
const many = ({ person, pipeline, agent }: ByCause): number => person + pipeline + agent

/** The last two months that are whole, or weeks, or days: the longest of which there are two. */
const lastTwo = (isWhole: (period: Period) => boolean, today: Day): readonly Period[] => {
  const { month, week, day } = Period.overBefore(today)
  const pairs = [month, week, day].map((last) => [last, Period.before(last)])
  return pairs.find((pair) => pair.every(isWhole)) ?? [day].filter(isWhole)
}

/** The events of a project with this list of them. */
export const Events = {
  in: (sql: Sql, list: EventList) => {
    const all = ProjectEvent.all(list)

    /** Answers how often an event happened in a time, by who did it. */
    const during = (period: Period): ((event: ProjectEvent) => ByCause) => {
      const { from, to } = Period.days(period)
      const rows = sql.run(
        `SELECT CASE type WHEN '' THEN json_array(category, action)
            ELSE json_array(category, action, type) END AS event,
          sum(person) AS person, sum(pipeline) AS pipeline, sum(agent) AS agent, sum(test) AS test
        FROM events WHERE day >= ? AND day < ? GROUP BY category, action, type`,
        from,
        to,
      )
      const counts = new Map(rows.map((row) => [row['event'], countsIn(row)]))
      return (event) => counts.get(keyOf(event)) ?? NEVER
    }

    return {
      during,

      isKnown: ProjectEvent.among(list),

      /** Those with all of these words that happened in the last time that is whole. */
      find: (
        words: readonly string[],
        isWhole: (period: Period) => boolean,
        today: Day,
      ): readonly EventFound[] => {
        const [period] = lastTwo(isWhole, today)
        if (period === undefined) return []

        const counts = during(period)
        return all
          .filter((event) => hasAll(event.join(' '), words))
          .map((event) => ({ event, period, count: many(counts(event)) }))
          .filter(({ count }) => count > 0)
          .toSorted((one, other) => other.count - one.count)
      },

      /** What happened lately, with at most so many events of each kind. */
      lately: (isWhole: (period: Period) => boolean, today: Day, most: number): HappenedLately => {
        const periods = lastTwo(isWhole, today)
        const countsOf = periods.map(during)
        const told = all
          .map((event) => ({ event, counts: countsOf.map((counts) => many(counts(event))) }))
          .filter(({ counts }) => sumOf(counts) > 0)

        const frequent = (kind: OfVisit | null): EventsLately => {
          const its = told.filter(({ event }) => ProjectEvent.visited(event) === kind)
          const inOrder = its.toSorted((one, other) => sumOf(other.counts) - sumOf(one.counts))
          return { periods, all: its.length, first: inOrder.slice(0, most) }
        }
        const inPlace = ({ first, ...rest }: EventsLately): EventsLately => {
          const shown = new Set(first)
          return { ...rest, first: told.filter((one) => shown.has(one)) }
        }
        return {
          events: inPlace(frequent(null)),
          parts: inPlace(frequent('part')),
          pages: frequent('page'),
        }
      },

      /** Adds events to the counts of a day: one row for each that differs, however many came. */
      add: (events: Message['events'], cause: Cause, day: Day): void => {
        if (events.length === 0) return

        sql.run(
          `INSERT INTO events (day, category, action, type, person, pipeline, agent, test)
          SELECT ?1, value ->> '$.event[0]', value ->> '$.event[1]', coalesce(value ->> '$.event[2]', ''),
            sum(value ->> 'times') * ?3, sum(value ->> 'times') * ?4,
            sum(value ->> 'times') * ?5, sum(value ->> 'times') * ?6
          FROM json_each(?2)
          GROUP BY 2, 3, 4
          ON CONFLICT DO UPDATE SET person = person + excluded.person,
            pipeline = pipeline + excluded.pipeline, agent = agent + excluded.agent,
            test = test + excluded.test`,
          day,
          JSON.stringify(events.map((one) => ('times' in one ? one : { event: one, times: 1 }))),
          ...byCause(cause, 1),
        )
      },
    }
  },
  many,
} as const
