import { Period, ProjectEvent, type Day, type EventList } from '@reflex/counting'
import type { Cause, Message } from '@reflex/messages'
import { byCause, countsIn, type ByCause } from './runs.ts'
import type { Sql } from './sql.ts'

const NEVER: ByCause = { person: 0, pipeline: 0, agent: 0, test: 0 }

const keyOf = (event: ProjectEvent): string => JSON.stringify(event)

/** How often something was done, whoever did it. A test does things on purpose. */
const many = ({ person, pipeline, agent }: ByCause): number => person + pipeline + agent

/** The events of a project with this list of them. */
export const Events = {
  in: (sql: Sql, list: EventList) => {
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
