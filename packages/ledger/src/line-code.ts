import { CodeAround } from '@reflex/lines'
import { Column, type Row, type Sql } from './sql.ts'

/** The code of a day stands beside its lines, so it is forgotten with them. */
const tableOf = (day: number | string): string =>
  `CREATE TABLE code_${day} (
    key INTEGER PRIMARY KEY,
    file TEXT NOT NULL,
    line INTEGER NOT NULL,
    first INTEGER NOT NULL,
    rows TEXT NOT NULL
  )`

const codeIn = (row: Row): CodeAround => ({
  file: Column.text(row, 'file'),
  line: Column.number(row, 'line'),
  first: Column.number(row, 'first'),
  rows: Column.text(row, 'rows').split('\n'),
})

/** The rows of code that came with the lines of a day: docs/specs/011-logs/logs.md, "Code". */
export const LineCode = {
  tableOf,

  in: (sql: Sql) => ({
    /** Keeps what is not there yet. */
    add: (day: number, all: readonly CodeAround[]): void => {
      for (const code of new Set(all)) {
        sql.run(
          `INSERT OR IGNORE INTO code_${day} (key, file, line, first, rows) VALUES (?, ?, ?, ?, ?)`,
          CodeAround.key(code),
          code.file,
          code.line,
          code.first,
          code.rows.join('\n'),
        )
      }
    },

    /** What a line of that day names, in its order. */
    of: (day: number, number: number): readonly CodeAround[] =>
      sql
        .run(
          `SELECT kept.* FROM lines_${day} AS l, json_each(l.code) AS named
          JOIN code_${day} AS kept ON kept.key = named.value WHERE l.number = ? ORDER BY named.key`,
          number,
        )
        .map(codeIn),

    drop: (day: number): void => {
      sql.run(`DROP TABLE code_${day}`)
    },
  }),
} as const
