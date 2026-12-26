import type { Place } from '@reflex/messages'
import type { Sql } from './sql.ts'

export const Versions = {
  in: (sql: Sql) => ({
    /** Hears of a version, in the stretch that began then. It came out when that happens first. */
    hear: (place: Place, name: string, began: number, now: number): void => {
      sql.run(
        `INSERT INTO versions (place, name, came_out, heard) VALUES (?1, ?2, ?3, ?4)
        ON CONFLICT DO UPDATE SET heard = excluded.heard WHERE heard < excluded.heard`,
        place,
        name,
        now,
        began,
      )
    },
  }),
} as const
