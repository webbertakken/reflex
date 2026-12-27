import { Column, type Sql } from '@reflex/ledger'
import type { Person } from './github.ts'
import { hexDigestOf, randomWord } from './random.ts'

const SECOND = 1000
const LASTS = 30 * 86_400 * SECOND

/** How long a window has to hand its pass to a frame. */
const A_PASS_LASTS = 60 * SECOND

/** What a browser gets that is let in. */
type Begun = { readonly token: string; readonly seconds: number }

/**
 * The browsers that are signed in: docs/specs/013-signing-in/signing-in.md, "A session". What they
 * show is never kept, only its digest. A session and those of the frames that it let in are of one
 * browser, which is known by the digest of the first.
 */
export const Sessions = {
  on: (sql: Sql) => {
    for (const table of ['sessions', 'passes'])
      sql.run(
        `CREATE TABLE IF NOT EXISTS ${table} (
          digest TEXT PRIMARY KEY, browser TEXT NOT NULL, person INTEGER NOT NULL,
          name TEXT NOT NULL, ends INTEGER NOT NULL, until INTEGER NOT NULL
        )`,
      )

    /** `until` is how long this itself is good, and `ends` when its browser has to sign in again. */
    const keep = (
      table: 'sessions' | 'passes',
      digest: string,
      browser: string,
      { number, name }: Person,
      ends: number,
      until = ends,
    ): void => {
      sql.run(
        `INSERT INTO ${table} (digest, browser, person, name, ends, until)
         VALUES (?, ?, ?, ?, ?, ?)`,
        digest,
        browser,
        number,
        name,
        ends,
        until,
      )
    }

    return {
      begin: async (person: Person, now: number): Promise<Begun> => {
        const token = randomWord()
        const digest = await hexDigestOf(token)
        for (const table of ['sessions', 'passes'])
          sql.run(`DELETE FROM ${table} WHERE until <= ?`, now)
        keep('sessions', digest, digest, person, now + LASTS)
        return { token, seconds: LASTS / SECOND }
      },

      whoHas: async (token: string, now: number): Promise<Person | null> => {
        const [row] = sql.run(
          `SELECT person, name FROM sessions WHERE digest = ? AND until > ?`,
          await hexDigestOf(token),
          now,
        )
        return row === undefined
          ? null
          : { number: Column.number(row, 'person'), name: Column.text(row, 'name') }
      },

      /** What lets one frame in on behalf of this session, or null when that is over. */
      passFor: async (token: string, now: number): Promise<string | null> => {
        const pass = randomWord()
        const [session, digest] = [await hexDigestOf(token), await hexDigestOf(pass)]
        const [row] = sql.run(
          `INSERT INTO passes (digest, browser, person, name, ends, until)
           SELECT ?, browser, person, name, ends, ? FROM sessions WHERE digest = ? AND until > ?
           RETURNING digest`,
          digest,
          now + A_PASS_LASTS,
          session,
          now,
        )
        return row === undefined ? null : pass
      },

      /** Lets a frame in, no longer than whoever gave the pass. Two at once cannot both have it. */
      takePass: async (
        pass: string,
        now: number,
      ): Promise<(Begun & { readonly person: Person }) | null> => {
        const token = randomWord()
        const [shown, digest] = [await hexDigestOf(pass), await hexDigestOf(token)]
        // Nothing may wait from here on, or somebody could take it in between.
        const [row] = sql.run(
          `DELETE FROM passes WHERE digest = ? AND until > ? RETURNING browser, person, name, ends`,
          shown,
          now,
        )
        if (row === undefined) return null

        const person = { number: Column.number(row, 'person'), name: Column.text(row, 'name') }
        const ends = Column.number(row, 'ends')
        keep('sessions', digest, Column.text(row, 'browser'), person, ends)
        return { person, token, seconds: Math.floor((ends - now) / SECOND) }
      },

      /** Ends this session and all that are of the same browser. */
      endBrowserOf: async (token: string): Promise<void> => {
        const digest = await hexDigestOf(token)
        const [row] = sql.run(`SELECT browser FROM sessions WHERE digest = ?`, digest)
        if (row === undefined) return
        for (const table of ['sessions', 'passes'])
          sql.run(`DELETE FROM ${table} WHERE browser = ?`, Column.text(row, 'browser'))
      },

      endAllOf: async (number: number): Promise<void> => {
        for (const table of ['sessions', 'passes'])
          sql.run(`DELETE FROM ${table} WHERE person = ?`, number)
      },
    }
  },
} as const
