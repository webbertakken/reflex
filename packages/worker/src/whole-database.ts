import { Column, type Row, type Sql } from '@reflex/ledger'

/** A table with all that stands in it, or an index, as it was made. */
export type Part = {
  readonly name: string
  readonly made: string
  readonly rows: readonly Row[]
}

/** Where SQLite itself notes the numbers that may never come back. It is there with the first table that has any. */
const NUMBERS = 'sqlite_sequence'

/** All of a database, to hand it to another object. What the runtime keeps in it for itself is left out. */
export const WholeDatabase = {
  of: (sql: Sql): readonly Part[] =>
    sql
      .run(
        `SELECT type, name, sql FROM sqlite_master
        WHERE type IN ('table', 'index') AND sql IS NOT NULL AND name NOT GLOB '_cf_*'
        ORDER BY type = 'index', name = '${NUMBERS}', rowid`,
      )
      .map((row) => {
        const name = Column.text(row, 'name')
        const rows = row['type'] === 'table' ? sql.run(`SELECT * FROM ${name}`) : []
        return { name, made: Column.text(row, 'sql'), rows }
      }),

  /** Puts all of it into a database that is empty, or nothing. */
  into: (sql: Sql, parts: readonly Part[]): void =>
    sql.whole(() => {
      for (const { name, made, rows } of parts) {
        sql.run(name === NUMBERS ? `DELETE FROM ${NUMBERS}` : made)
        for (const row of rows) {
          const columns = Object.keys(row)
          const places = columns.map(() => '?')
          sql.run(
            `INSERT INTO ${name} (${columns.join(', ')}) VALUES (${places.join(', ')})`,
            ...Object.values(row).map((value) =>
              value instanceof ArrayBuffer ? new Uint8Array(value) : value,
            ),
          )
        }
      }
    }),
} as const
