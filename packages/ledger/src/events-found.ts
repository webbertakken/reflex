import { Day, ProjectEvent, type EventList } from '@reflex/counting'
import { Called, type EventNames } from '@reflex/messages'
import { Column, type Sql } from './sql.ts'
import { hasAll } from './words.ts'

/** So many days back an event is found, of which today is the last. */
const DAYS = 30

/** An event that was found, by what its makers call it, and how often it happened in those days. */
export type EventFound = {
  readonly event: ProjectEvent
  readonly name: string
  readonly count: number
}

/** Finds events by their words, by what their makers call them, and by the groups that they are in. */
export const EventsFound = {
  days: DAYS,

  in:
    (sql: Sql, list: EventList, names: () => EventNames) =>
    (
      words: readonly string[],
      now: number,
      most: number,
    ): { readonly all: number; readonly first: readonly EventFound[] } => {
      if (words.length === 0) return { all: 0, first: [] }

      const today = Day.of(new Date(now))
      const counts = new Map(
        sql
          .run(
            `SELECT json_array(category, action, type) AS event, sum(person + pipeline + agent) AS count
            FROM events WHERE day > ? AND day <= ? GROUP BY category, action, type`,
            today - DAYS,
            today,
          )
          .map((row) => [Column.text(row, 'event'), Column.number(row, 'count')]),
      )
      const countOf = ([category, action, type = '']: ProjectEvent): number =>
        counts.get(JSON.stringify([category, action, type])) ?? 0

      const all = ProjectEvent.all(list).filter((event) => countOf(event) > 0)
      const called = Called.by(names())
      const inGroups = Map.groupBy(
        called
          .groups(all)
          .flatMap(({ name, holds }) =>
            holds.flatMap(({ events }) => events.map((event) => ({ event, group: name }))),
          ),
        ({ event }) => event,
      )
      const found = Array.from(inGroups, ([event, its]) => ({
        event,
        name: called.event(event).name,
        count: countOf(event),
        groups: its.map(({ group }) => group),
      }))
        .filter(({ event, name, groups }) => hasAll([...event, name, ...groups].join(' '), words))
        .map(({ event, name, count }) => ({ event, name, count }))
        .toSorted((one, other) => other.count - one.count)
      return { all: found.length, first: found.slice(0, most) }
    },
} as const
