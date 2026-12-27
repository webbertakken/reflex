import { Column, type Sql } from '@reflex/ledger'
import type { Account } from './github.ts'
import { hexDigestOf, randomWord } from './random.ts'

const DAY = 86_400

/** docs/specs/013-signing-in/signing-in.md, "A session". */
const LASTS = 30 * DAY

/** The browsers that are signed in. What they show is never kept, only its digest. */
export const Sessions = {
  on: (sql: Sql) => {
    sql.run(
      `CREATE TABLE IF NOT EXISTS sessions (
        digest TEXT PRIMARY KEY, account INTEGER NOT NULL, name TEXT NOT NULL, until INTEGER NOT NULL
      )`,
    )

    return {
      begin: async (
        { number, name }: Account,
        now: number,
        seconds = LASTS,
      ): Promise<{ readonly token: string; readonly seconds: number }> => {
        const token = randomWord()
        const digest = await hexDigestOf(token)
        sql.run(`DELETE FROM sessions WHERE until <= ?`, now)
        sql.run(
          `INSERT INTO sessions (digest, account, name, until) VALUES (?, ?, ?, ?)`,
          digest,
          number,
          name,
          now + seconds * 1000,
        )
        return { token, seconds }
      },

      whoHas: async (token: string, now: number): Promise<Account | null> => {
        const [row] = sql.run(
          `SELECT account, name FROM sessions WHERE digest = ? AND until > ?`,
          await hexDigestOf(token),
          now,
        )
        if (row === undefined) return null
        return { number: Column.number(row, 'account'), name: Column.text(row, 'name') }
      },

      end: async (token: string): Promise<void> => {
        sql.run(`DELETE FROM sessions WHERE digest = ?`, await hexDigestOf(token))
      },

      endAllOf: async (number: number): Promise<void> => {
        sql.run(`DELETE FROM sessions WHERE account = ?`, number)
      },
    }
  },
} as const
