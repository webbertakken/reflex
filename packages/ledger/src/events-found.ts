import { Day, ProjectEvent, type EventList } from '@reflex/counting'
import { Called, type EventNames } from '@reflex/messages'
import { Column, type Sql } from './sql.ts'
import { farFrom, hasAll } from './words.ts'

/** So many days back an event is found, of which today is the last. */
const DAYS = 30

/** What was found, by what its makers call it, and how often it happened in those days. */
export type EventFound = {
  readonly name: string
  readonly count: number
  /** How far its name is from what was asked for, where 0 is that very name. */
  readonly far: number
} & (
  | { readonly is: 'event'; readonly event: ProjectEvent }
  /** Several events that have one page together. */
  | { readonly is: 'group' | 'timing' }
)

/** What was found of events, and the first day of which any is known. */
export type EventsKnown = {
  readonly pages: SomeFound
  readonly events: SomeFound
  readonly since: number | null
}

export type SomeFound = { readonly all: number; readonly first: readonly EventFound[] }

const NONE: SomeFound = { all: 0, first: [] }

/** The visits of a part are those of its pages, which are found by themselves. */
const isPart = ([category, action]: ProjectEvent): boolean =>
  category === 'visit' && action === 'part'

const isVisit = ([category, action, path]: ProjectEvent): boolean =>
  category === 'visit' && action === 'page' && path !== undefined

const isOfPage = (one: EventFound): boolean => one.is === 'event' && isVisit(one.event)

/** Every visit has the same two words before its path, by which nobody looks for one. */
const ownWords = (event: ProjectEvent): string => {
  const [, , path = ''] = event
  return isVisit(event) ? path : event.join(' ')
}

const nameOf = (event: ProjectEvent, name: string): string =>
  name === event.join(' ') ? ownWords(event) : name

/** What stands for all pages with the path of one filled in is no name of that page. */
const ownNameOf = (event: ProjectEvent, name: string): string => {
  const [, , path = ''] = event
  return isVisit(event) && name.split(' ').includes(path) ? event.join(' ') : name
}

/**
 * Finds events by their words, by what their makers call them, and by the groups that they are in,
 * and groups and timings by their name.
 */
export const EventsFound = {
  days: DAYS,

  in:
    (sql: Sql, list: EventList, names: () => EventNames) =>
    (words: readonly string[], now: number, most: number): EventsKnown => {
      if (words.length === 0) return { pages: NONE, events: NONE, since: null }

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

      const all = ProjectEvent.all(list).filter((event) => countOf(event) > 0 && !isPart(event))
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
        groups.flatMap(({ name, means, holds }) =>
          // A group that nobody made is called by words that are no name.
          holds.flatMap(({ events }) =>
            events.map((event) => ({ event, group: means === null ? '' : name })),
          ),
        ),
        ({ event }) => event,
      )
      const events = Array.from(inGroups, ([event, within]) => ({
        event,
        name: ownNameOf(event, called.event(event).name),
        within: within.map(({ group }) => group),
      }))
        .filter(({ event, name, within }) =>
          hasAll([ownWords(event), nameOf(event, name), ...within].join(' '), words),
        )
        .map(({ event, name }) => ({ is: 'event' as const, event, name, count: countOf(event) }))
      const farOf = (one: (typeof together)[number] | (typeof events)[number]): number =>
        farFrom(one.is === 'event' ? nameOf(one.event, one.name) : one.name, words)
      const found = [...together, ...events]
        .map((one) => ({ ...one, far: farOf(one) }))
        .toSorted((one, other) => one.far - other.far || other.count - one.count)
      const some = (those: readonly EventFound[]): SomeFound => ({
        all: those.length,
        first: those.slice(0, most),
      })
      const [first] = sql.run(`SELECT day FROM events ORDER BY day LIMIT 1`)
      return {
        since: first === undefined ? null : Day.begins(Column.number(first, 'day')),
        pages: some(found.filter(isOfPage)),
        events: some(found.filter((one) => !isOfPage(one))),
      }
    },
} as const
