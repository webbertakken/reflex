import type { Place } from '@reflex/messages'
import type { Version } from '@reflex/problems'
import { Column, onlyRow, type Sql } from './sql.ts'

const HOUR = 3_600_000

/** Names every place, so that an index finds the rest. */
const ANYWHERE = `place IN ('machine', 'browser', 'server')`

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

    /** Every version that came out since then and told something, the first one first. */
    since: (moment: number): readonly Version[] =>
      sql
        .run(
          `SELECT name, min(came_out) AS came_out FROM versions
          WHERE ${ANYWHERE} AND heard >= ?1 - ?2 AND NOT EXISTS (SELECT 1 FROM versions AS older
            WHERE older.${ANYWHERE} AND older.name = versions.name AND older.came_out < ?1)
          GROUP BY name ORDER BY min(came_out), name`,
          moment,
          HOUR,
        )
        .map((row) => ({
          name: Column.text(row, 'name'),
          cameOut: Column.number(row, 'came_out'),
        })),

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

    /** The newest version that came out since then, or null once this one was heard of itself. */
    insteadOf: (place: Place, name: string, since: number): Version | null => {
      const [row] = sql.run(
        `SELECT name, came_out FROM versions
        WHERE place = ?1 AND came_out > ?3 AND heard > 0 AND NOT EXISTS (
          SELECT 1 FROM versions WHERE place = ?1 AND name = ?2 AND heard > 0)
        ORDER BY came_out DESC LIMIT 1`,
        place,
        name,
        since,
      )
      return row === undefined
        ? null
        : { name: Column.text(row, 'name'), cameOut: Column.number(row, 'came_out') }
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
