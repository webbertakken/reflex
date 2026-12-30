import { Face } from '@reflex/messages'
import type { Refused } from './repairs.ts'
import { Column, type Sql } from './sql.ts'

/** What people know the project by: docs/specs/010-places/face.md. */
export const Faces = {
  in: (sql: Sql) => ({
    /** Takes it in the place of the one before. */
    take: (text: string): { readonly taken: true } | Refused => {
      const reading = Face.read(text)
      if ('refused' in reading) return reading

      const { name, picture } = reading.read
      sql.run(
        `INSERT INTO face (only, name, picture) VALUES (1, ?, ?)
        ON CONFLICT DO UPDATE SET name = excluded.name, picture = excluded.picture`,
        name,
        picture,
      )
      return { taken: true }
    },

    /** Null for as long as its makers gave it none. */
    now: (): Face | null => {
      const [row] = sql.run(`SELECT name, picture FROM face`)
      if (row === undefined) return null
      const picture = row['picture'] === null ? null : Column.text(row, 'picture')
      return { name: Column.text(row, 'name'), picture }
    },
  }),
} as const
