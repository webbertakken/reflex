import { ProjectEvent, type EventList } from '@reflex/counting'
import { EventNames } from '@reflex/messages'
import type { Refused } from './repairs.ts'
import { Column, type Sql } from './sql.ts'

/** How many events there are, and those for which no name stands. */
export type Named = { readonly events: number; readonly without: readonly ProjectEvent[] }

const NONE: EventNames = { names: [], groups: [] }

const isThem = (value: object): value is EventNames => 'names' in value && 'groups' in value

/** What the makers call the events on this list: docs/specs/006-counting/names.md. */
export const NamesOfEvents = {
  in: (sql: Sql, list: EventList) => ({
    /** Takes them in the place of all that were there. */
    take: (text: string): Named | Refused => {
      const reading = EventNames.read(text, list)
      if ('refused' in reading) return reading

      sql.run(
        `INSERT INTO names (only, names) VALUES (1, ?)
        ON CONFLICT DO UPDATE SET names = excluded.names`,
        JSON.stringify(reading.read),
      )
      return {
        events: ProjectEvent.all(list).length,
        without: EventNames.without(reading.read, list),
      }
    },

    all: (): EventNames => {
      const [row] = sql.run(`SELECT names FROM names`)
      return row === undefined ? NONE : Column.json(row, 'names', isThem)
    },
  }),
} as const
