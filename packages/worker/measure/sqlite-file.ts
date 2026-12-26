import { DatabaseSync, type SQLOutputValue } from 'node:sqlite'
import type { Sql } from '@reflex/ledger'

const asDurableObjectsDo = (value: SQLOutputValue) => {
  if (typeof value === 'bigint') return Number(value)
  return value instanceof Uint8Array ? Uint8Array.from(value).buffer : value
}

/** The database of a product in its file, to fill it quickly while no Reflex runs on it. */
export const sqliteFile = (path: string): Sql => {
  const database = new DatabaseSync(path)
  database.exec('PRAGMA synchronous = OFF')

  return {
    run: (statement, ...values) =>
      database
        .prepare(statement)
        .all(...values)
        .map((row) =>
          Object.fromEntries(
            Object.entries(row).map(([name, value]) => [name, asDurableObjectsDo(value)]),
          ),
        ),

    whole: (work) => {
      database.exec('BEGIN')
      const result = work()
      database.exec('COMMIT')
      return result
    },
  }
}
