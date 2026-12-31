import { Column, type Row, type Sql } from './sql.ts'

/** So few that a project of any size fits in the memory that all projects share. */
const ROWS_AT_ONCE = 500

/** A picture has up to 1 MB, and these stand one by one. */
const OF_PICTURES = 'report_pictures'

/** All tables but those of the source maps, for the makers handed those over themselves. */
const TABLES = `SELECT name FROM sqlite_master WHERE type = 'table'
  AND name NOT IN ('maps', 'mapped', 'blocks')
  AND name NOT GLOB '_cf_*' AND name NOT GLOB 'sqlite_*' ORDER BY name`

const keyIn = (row: Row, column: string): string | number =>
  typeof row[column] === 'number' ? row[column] : Column.text(row, column)

/** The rows of a table, a few at a time. Each comes once, also when others are written in between. */
function* rowsOf(sql: Sql, table: string): Generator<readonly Row[]> {
  const key = sql
    .run(`SELECT name FROM pragma_table_info(?) WHERE pk > 0 ORDER BY pk`, table)
    .map((row) => Column.text(row, 'name'))
  const [names, marks] = [key.join(', '), key.map(() => '?').join(', ')]
  const most = table === OF_PICTURES ? 1 : ROWS_AT_ONCE
  const few = (where: string, after: readonly (string | number)[]) =>
    sql.run(`SELECT * FROM ${table} ${where} ORDER BY ${names} LIMIT ${most}`, ...after)

  let rows = few('', [])
  for (let last = rows.at(-1); last !== undefined; last = rows.at(-1)) {
    yield rows
    const row = last
    rows = few(
      `WHERE (${names}) > (${marks})`,
      key.map((column) => keyIn(row, column)),
    )
  }
}

/** A row on a line of its own, with its bytes as base64, for JSON knows none. */
const lineOf = (row: Row): string =>
  JSON.stringify(row, (_, value: unknown) =>
    value instanceof ArrayBuffer ? new Uint8Array(value).toBase64() : value,
  )

/** What is kept of a project, as its makers take it along: docs/specs/014-accounts/accounts.md, "When it ends". */
export const AsJson = {
  /** One object with the rows of each table by its name, in pieces that follow each other. */
  of: function* (sql: Sql): Generator<string> {
    let before = '{'
    for (const name of sql.run(TABLES).map((row) => Column.text(row, 'name'))) {
      yield `${before}\n"${name}": [`
      let between = '\n'
      for (const rows of rowsOf(sql, name)) {
        yield `${between}${rows.map(lineOf).join(',\n')}`
        between = ',\n'
      }
      yield ']'
      before = ','
    }
    yield '\n}\n'
  },
} as const
