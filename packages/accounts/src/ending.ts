import { Column, onlyRow, type Row, type Sql } from '@reflex/ledger'
import { KeyUses } from './key-uses.ts'
import type { Refused } from './refused.ts'

const DAY = 86_400_000

/** For how long what was ended can be taken back. */
const TAKEN_BACK_WITHIN = 30 * DAY

/** A project that was ended so long ago that nobody can take it back. */
export type ProjectToGo = {
  readonly account: string
  readonly project: string
  readonly object: string
}

/** When it is gone for good what this row tells of, or null when nobody ended it. */
export const goneIn = (row: Row): number | null => {
  const ended = Column.orNull(row, 'ended')
  return ended === null ? null : ended + TAKEN_BACK_WITHIN
}

/** How a project ends, or a whole account: docs/specs/014-accounts/accounts.md, "When it ends". */
export const Ending = {
  in: (sql: Sql, idOf: (account: string) => number) => {
    /** What can be ended: a project of this account, or the whole of it without the name of one. */
    const toEnd = (account: string, project: string | null) => {
      const id = idOf(account)
      const [table, where, values] =
        project === null
          ? (['accounts', 'id = ?', [id]] as const)
          : (['projects', 'account = ? AND name = ?', [id, project]] as const)
      const [row] = sql.run(`SELECT ended FROM ${table} WHERE ${where}`, ...values)
      return {
        called: project === null ? account : `${account}/${project}`,
        isThere: row !== undefined,
        gone: row === undefined ? null : goneIn(row),
        setEnded: (ended: number | null): void => {
          sql.run(`UPDATE ${table} SET ended = ? WHERE ${where}`, ended, ...values)
        },
      }
    }

    return {
      /** Ends a project, or the account with all that is in it. It can be taken back for 30 days. */
      end: (
        name: string,
        project: string | null,
        now: number,
      ): { readonly ended: true } | Refused => {
        const { called, isThere, gone, setEnded } = toEnd(name, project)
        if (!isThere) return { refused: `there is no ${called}` }
        if (gone !== null) return { refused: `${called} was ended already` }

        setEnded(now)
        return { ended: true }
      },

      takeBack: (
        name: string,
        project: string | null,
        now: number,
      ): { readonly back: true } | Refused => {
        const { called, gone, setEnded } = toEnd(name, project)
        if (gone === null) return { refused: `${called} was not ended` }
        // Some of it may be gone already.
        if (gone <= now) return { refused: `${called} was ended too long ago` }

        setEnded(null)
        return { back: true }
      },

      /** When the first thing that was ended is to go, or null when nothing was. */
      nextToGo: (): number | null => {
        const row = onlyRow(
          sql.run(
            `SELECT min(ended) AS first FROM
            (SELECT ended FROM accounts UNION ALL SELECT ended FROM projects)`,
          ),
        )
        const first = Column.orNull(row, 'first')
        return first === null ? null : first + TAKEN_BACK_WITHIN
      },

      /** All projects that cannot be taken back any more, by themselves or with their account. */
      toGo: (now: number): readonly ProjectToGo[] =>
        sql
          .run(
            `SELECT accounts.name AS account, projects.name AS project, object FROM projects JOIN accounts ON accounts.id = projects.account
            WHERE min(coalesce(projects.ended, ?1), coalesce(accounts.ended, ?1)) <= ?1 - ?2`,
            now,
            TAKEN_BACK_WITHIN,
          )
          .map((row) => ({
            account: Column.text(row, 'account'),
            project: Column.text(row, 'project'),
            object: Column.text(row, 'object'),
          })),

      /** Forgets a project whose object is empty now. */
      forget: (object: string): void => {
        sql.run(`DELETE FROM projects WHERE object = ?`, object)
      },

      /**
       * Forgets the accounts that cannot be taken back any more, once none of their projects is left,
       * and gives their names. Those stay taken, for a tool that is out there goes on sending there.
       */
      forgetEnded: (now: number): readonly string[] =>
        sql.whole(() => {
          const gone = sql.run(
            `DELETE FROM accounts WHERE ended <= ?
              AND NOT EXISTS (SELECT 1 FROM projects WHERE account = accounts.id) RETURNING id, name`,
            now - TAKEN_BACK_WITHIN,
          )
          for (const row of gone) {
            for (const table of ['people', 'expected', 'keys', 'listeners'])
              sql.run(`DELETE FROM ${table} WHERE account = ?`, Column.number(row, 'id'))
            sql.run(`INSERT INTO gone (name) VALUES (?)`, Column.text(row, 'name'))
            sql.run(
              `INSERT INTO gone (name) SELECT name FROM former WHERE account = ?`,
              Column.number(row, 'id'),
            )
            sql.run(`DELETE FROM former WHERE account = ?`, Column.number(row, 'id'))
          }
          KeyUses.in(sql).forget()
          return gone.map((row) => Column.text(row, 'name'))
        }),
    }
  },
} as const
