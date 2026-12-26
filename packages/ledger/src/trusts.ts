import { Trust } from '@reflex/tasks'
import { Column, type Sql } from './sql.ts'

const isTrust = (value: unknown): value is Trust =>
  typeof value === 'object' && value !== null && 'held' in value && 'went' in value

/** A kind of repair that earned the question whether the next may go without a person. */
export type Asking = { readonly kind: string; readonly held: number }

/** What each kind of repair has earned. */
export const Trusts = {
  in: (sql: Sql) => ({
    of: (kind: string): Trust => {
      const [row] = sql.run(`SELECT trust FROM trusts WHERE kind = ?`, kind)
      return row === undefined ? Trust.none : Column.json(row, 'trust', isTrust)
    },

    keep: (kind: string, trust: Trust): void => {
      sql.run(
        `INSERT INTO trusts (kind, trust) VALUES (?, ?)
        ON CONFLICT DO UPDATE SET trust = excluded.trust`,
        kind,
        JSON.stringify(trust),
      )
    },

    asking: (): Asking[] =>
      sql
        .run(`SELECT * FROM trusts ORDER BY kind`)
        .map((row) => ({
          kind: Column.text(row, 'kind'),
          trust: Column.json(row, 'trust', isTrust),
        }))
        .filter(({ trust }) => Trust.asks(trust))
        .map(({ kind, trust: { held } }) => ({ kind, held })),
  }),
} as const
