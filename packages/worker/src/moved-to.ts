import { Column, type Sql } from '@reflex/ledger'

/** Where all went that an object keeps. It is a table beside those of the ledger, and is there only since then. */
export const MovedTo = {
  read: (sql: Sql): string | null => {
    const [isThere] = sql.run(`SELECT 1 FROM sqlite_master WHERE name = 'moved_to'`)
    const [row] = isThere === undefined ? [] : sql.run(`SELECT object FROM moved_to`)
    return row === undefined ? null : Column.text(row, 'object')
  },

  write: (sql: Sql, object: string): void => {
    sql.whole(() => {
      sql.run(`CREATE TABLE moved_to (object TEXT NOT NULL)`)
      sql.run(`INSERT INTO moved_to (object) VALUES (?)`, object)
    })
  },
} as const
