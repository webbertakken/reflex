import type { ProjectEvent } from '@reflex/counting'
import { Column, type Sql } from './sql.ts'

/**
 * By when at the latest a project could tell each of its events: docs/specs/006-counting/changes.md.
 * So of one that comes seldom it is known that it did not come, and not only that nobody heard of it.
 */
export const KnownEvents = {
  in: (sql: Sql) => ({
    /** Keeps that these are what it can tell by now. One that was there already keeps its moment. */
    keep: (events: readonly ProjectEvent[], now: number): void => {
      const all = JSON.stringify(events.map((event) => JSON.stringify(event)))
      sql.run(`DELETE FROM known_events WHERE event NOT IN (SELECT value FROM json_each(?))`, all)
      sql.run(
        `INSERT INTO known_events (event, since) SELECT value, ?2 FROM json_each(?1)
        WHERE true ON CONFLICT DO NOTHING`,
        all,
        now,
      )
    },

    /** Each by its words in JSON. */
    since: (): ReadonlyMap<string, number> =>
      new Map(
        sql
          .run(`SELECT event, since FROM known_events`)
          .map((row) => [Column.text(row, 'event'), Column.number(row, 'since')]),
      ),
  }),
} as const
