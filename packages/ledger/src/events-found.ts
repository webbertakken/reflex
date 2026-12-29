import { Day, ProjectEvent, type EventList } from '@reflex/counting'
import { Called, type EventNames } from '@reflex/messages'
import { Column, type Sql } from './sql.ts'
import { hasAll } from './words.ts'

/** So many days back an event is found, of which today is the last. */
const DAYS = 30

/** What was found, by what its makers call it, and how often it happened in those days. */
export type EventFound = { readonly name: string; readonly count: number } & (
  | { readonly is: 'event'; readonly event: ProjectEvent }
  /** Several events that have one page together. */
  | { readonly is: 'group' | 'timing' }
)

/**
 * Finds events by their words, by what their makers call them, and by the groups that they are in,
 * and groups and timings by their name.
 */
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
      const its = names()
      const called = Called.by(its)
      const groups = called.groups(all)
      const often = (events: readonly ProjectEvent[]): number =>
        events.reduce((sum, event) => sum + countOf(event), 0)
      const together = [
        // What nobody grouped stands under the first words of its events, and those are found by themselves.
        ...groups
          .filter(({ means }) => means !== null)
          .map(({ name, total }) => ({ is: 'group' as const, name, count: often(total) })),
        ...(its.timings ?? []).map(({ name, ranges }) => ({
          is: 'timing' as const,
          name,
          count: often(ranges.flatMap(({ events }) => events)),
        })),
      ].filter(({ name }) => hasAll(name, words))
      const inGroups = Map.groupBy(
        groups.flatMap(({ name, holds }) =>
          holds.flatMap(({ events }) => events.map((event) => ({ event, group: name }))),
        ),
        ({ event }) => event,
      )
      const events = Array.from(inGroups, ([event, within]) => ({
        event,
        name: called.event(event).name,
        within: within.map(({ group }) => group),
      }))
        .filter(({ event, name, within }) => hasAll([...event, name, ...within].join(' '), words))
        .map(({ event, name }) => ({ is: 'event' as const, event, name, count: countOf(event) }))
      const found = [...together, ...events].toSorted((one, other) => other.count - one.count)
      return { all: found.length, first: found.slice(0, most) }
    },
} as const
