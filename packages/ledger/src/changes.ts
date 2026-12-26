import type { Sql } from './sql.ts'

/**
 * How the tables of an older ledger become those of `schema.ts`: the first is what makes number 2 of
 * number 1. None of them changes again once it is on `main`, for some ledgers have had it already.
 */
export const CHANGES: readonly (readonly string[])[] = [
  [
    // Nobody wrote down when a person chose to have a problem only counted.
    `ALTER TABLE problems RENAME COLUMN only_counted TO was_only_counted`,
    `ALTER TABLE problems ADD COLUMN only_counted INTEGER`,
    `UPDATE problems SET only_counted = first WHERE was_only_counted = 1`,
    `ALTER TABLE problems DROP COLUMN was_only_counted`,

    // A repair that was taken went onto the queue before that: when it was taken is the closest known.
    `ALTER TABLE tasks ADD COLUMN put INTEGER NOT NULL DEFAULT 0`,
    `UPDATE tasks SET put = coalesce(
      (SELECT asked FROM whys WHERE whys.id = tasks.id),
      (SELECT min(at) FROM acts WHERE acts.task = tasks.id),
      json_extract(task, '$.since')
    )`,
    `ALTER TABLE whys DROP COLUMN asked`,
  ],
  [`ALTER TABLE tasks ADD COLUMN told INTEGER`],
  [`CREATE TABLE tables (only INTEGER PRIMARY KEY CHECK (only = 1), number INTEGER NOT NULL)`],
  [
    `CREATE TABLE spots (
      problem INTEGER NOT NULL,
      version TEXT NOT NULL,
      file TEXT NOT NULL,
      line INTEGER NOT NULL,
      came INTEGER NOT NULL,
      last INTEGER NOT NULL,
      PRIMARY KEY (problem, version, file, line)
    ) WITHOUT ROWID`,
    `CREATE TABLE maps (
      version TEXT NOT NULL,
      file TEXT NOT NULL,
      line INTEGER NOT NULL,
      column INTEGER NOT NULL,
      block TEXT NOT NULL,
      put INTEGER NOT NULL,
      PRIMARY KEY (version, file, line, column)
    )`,
  ],
  [
    `CREATE TABLE seen_on (
      problem INTEGER NOT NULL,
      page TEXT NOT NULL,
      came INTEGER NOT NULL,
      last INTEGER NOT NULL,
      PRIMARY KEY (problem, page)
    ) WITHOUT ROWID`,
  ],
]

/** The number of tables that do not know it: those of before number 4 are told apart by a column. */
export const numberBeforeThat = (sql: Sql): number => {
  const columns = new Set(sql.run(`PRAGMA table_info(tasks)`).map((column) => column['name']))
  if (columns.has('told')) return 3
  return columns.has('put') ? 2 : 1
}
