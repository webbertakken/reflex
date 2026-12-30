import { Column, type Sql } from '@reflex/ledger'
import type { KeyOf } from './key.ts'

/** A use is written down again only after this, for a key that is busy would write without end. */
const AGAIN_AFTER = 3_600_000

/** What asks for the tasks of all projects is of none. */
const NONE = 0

/** Where a key was used last, or null for what is of no project, and when, to within an hour. */
export type KeyUse = { readonly project: string | null; readonly at: number }

/** When and where the keys of an account were used: docs/specs/014-accounts/accounts.md, "Its keys". */
export const KeyUses = {
  within: AGAIN_AFTER,

  in: (sql: Sql) => {
    sql.run(`CREATE TABLE IF NOT EXISTS key_uses (
      digest TEXT NOT NULL,
      project INTEGER NOT NULL, -- 0 for what is of no project
      at INTEGER NOT NULL,
      PRIMARY KEY (digest, project)
    ) WITHOUT ROWID`)

    return {
      /** Writes down that a key opened something. A project that is not there leaves nothing behind. */
      write: (digest: string, account: number, project: string | null, now: number): void => {
        sql.run(
          `INSERT INTO key_uses (digest, project, at)
          SELECT ?1, nth, ?4 FROM (
            SELECT ${NONE} AS nth WHERE ?3 IS NULL
            UNION ALL SELECT nth FROM projects WHERE account = ?2 AND name = ?3 AND ended IS NULL
          ) WHERE true
          ON CONFLICT DO UPDATE SET at = excluded.at WHERE at <= excluded.at - ${AGAIN_AFTER}
            -- Whether an old key is still in use has to be known at once.
            OR at < (SELECT max(newer.made) FROM keys JOIN keys AS newer USING (account, of)
              WHERE keys.digest = excluded.digest)`,
          digest,
          account,
          project,
          now,
        )
      },

      /** Of the newest key of a kind, or of those before it that still open, the last use first. */
      of: (
        account: number,
        of: KeyOf,
        { isOlder, now }: { readonly isOlder: boolean; readonly now: number },
      ): readonly KeyUse[] =>
        sql
          .run(
            `SELECT projects.name, max(key_uses.at) AS at
            FROM keys JOIN key_uses USING (digest) LEFT JOIN projects ON nth = key_uses.project
            WHERE keys.account = ? AND of = ? AND ended IS NULL
              AND (until IS NOT NULL) = ? AND coalesce(until > ?, 1)
            GROUP BY key_uses.project ORDER BY at DESC, key_uses.project`,
            account,
            of,
            Number(isOlder),
            now,
          )
          .map((row) => ({
            project: row['name'] === null ? null : Column.text(row, 'name'),
            at: Column.number(row, 'at'),
          })),

      /** Keys that open nothing any more need no uses. */
      forget: (): void => {
        sql.run(`DELETE FROM key_uses WHERE digest NOT IN (SELECT digest FROM keys)`)
      },
    }
  },
} as const
