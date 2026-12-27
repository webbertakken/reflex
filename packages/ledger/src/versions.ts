import type { Place } from '@reflex/messages'
import type { Version } from '@reflex/problems'
import { Column, onlyRow, type Sql } from './sql.ts'

export const Versions = {
  in: (sql: Sql) => ({
    /**
     * Hears of a version, in the stretch that began then, and tells whether that is the first time
     * in it. A version came out when it was first heard of.
     */
    hear: (place: Place, name: string, began: number, now: number): boolean =>
      sql.run(
        `INSERT INTO versions (place, name, came_out, heard) VALUES (?1, ?2, ?3, ?4)
        ON CONFLICT DO UPDATE SET heard = excluded.heard WHERE heard < excluded.heard
        RETURNING name`,
        place,
        name,
        now,
        began,
      ).length > 0,

    /** A version that somebody names came out now, unless it was heard of before. */
    name: (place: Place, name: string, now: number): void => {
      sql.run(
        `INSERT INTO versions (place, name, came_out, heard) VALUES (?, ?, ?, 0)
        ON CONFLICT DO NOTHING`,
        place,
        name,
        now,
      )
    },

    /** A version that was heard of or named, or null. */
    heard: (place: Place, name: string): Version | null => {
      const [row] = sql.run(
        `SELECT came_out FROM versions WHERE place = ? AND name = ?`,
        place,
        name,
      )
      return row === undefined ? null : { name, cameOut: Column.number(row, 'came_out') }
    },

    /** The same of one that the ledger itself knows of. */
    find: (place: Place, name: string): Version => {
      const rows = sql.run(
        `SELECT came_out FROM versions WHERE place = ? AND name = ?`,
        place,
        name,
      )
      return { name, cameOut: Column.number(onlyRow(rows), 'came_out') }
    },
  }),
} as const
