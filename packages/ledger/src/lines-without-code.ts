import { Column, type Sql } from './sql.ts'

/** Makes room for code beside the days of lines of an older ledger. It never changes again. */
export const linesWithoutCode = (sql: Sql): void => {
  const days = sql.run(
    `SELECT substr(name, 7) AS day FROM sqlite_master WHERE type = 'table' AND name GLOB 'lines_[0-9]*'`,
  )
  for (const day of days.map((row) => Column.text(row, 'day'))) {
    sql.run(`ALTER TABLE lines_${day} ADD COLUMN code TEXT`)
    sql.run(`CREATE TABLE code_${day} (
      key INTEGER PRIMARY KEY,
      file TEXT NOT NULL,
      line INTEGER NOT NULL,
      first INTEGER NOT NULL,
      rows TEXT NOT NULL
    )`)
  }
}
