import type { Sql } from './sql.ts'

/**
 * What a ledger keeps: docs/specs/003-system-architecture/architecture.md, "What is kept".
 *
 * Runs and errors are totals: how many there had been by the end of a stretch. A stretch begins with
 * each hour and with each new problem, so whatever ran since its first error is one subtraction.
 */
const TABLES = [
  `CREATE TABLE about (
    only INTEGER PRIMARY KEY CHECK (only = 1),
    vocabulary TEXT NOT NULL,
    began INTEGER NOT NULL
  )`,

  `CREATE TABLE versions (
    place TEXT NOT NULL,
    name TEXT NOT NULL,
    came_out INTEGER NOT NULL,
    heard INTEGER NOT NULL, -- the stretch in which it last told something
    PRIMARY KEY (place, name)
  ) WITHOUT ROWID`,

  `CREATE TABLE runs (
    place TEXT NOT NULL,
    version TEXT NOT NULL,
    began INTEGER NOT NULL, -- when the stretch did
    person INTEGER NOT NULL,
    pipeline INTEGER NOT NULL,
    agent INTEGER NOT NULL,
    test INTEGER NOT NULL,
    last INTEGER NOT NULL, -- when its last message came
    PRIMARY KEY (place, version, began)
  ) WITHOUT ROWID`,

  `CREATE TABLE events (
    day INTEGER NOT NULL,
    category TEXT NOT NULL,
    action TEXT NOT NULL,
    type TEXT NOT NULL, -- empty for an action that says it all
    person INTEGER NOT NULL,
    pipeline INTEGER NOT NULL,
    agent INTEGER NOT NULL,
    test INTEGER NOT NULL,
    PRIMARY KEY (day, category, action, type)
  ) WITHOUT ROWID`,

  `CREATE TABLE visitors (
    day INTEGER NOT NULL,
    word TEXT NOT NULL,
    told INTEGER NOT NULL,
    PRIMARY KEY (day, word)
  ) WITHOUT ROWID`,

  `CREATE TABLE tallies (
    month INTEGER NOT NULL,
    counted TEXT NOT NULL, -- projects or folders
    way TEXT NOT NULL, -- empty for all of them together
    seen BLOB NOT NULL,
    PRIMARY KEY (month, counted, way)
  ) WITHOUT ROWID`,
]

export const Schema = {
  isThere: (sql: Sql): boolean =>
    sql.run(`SELECT 1 FROM sqlite_master WHERE name = 'about'`).length > 0,

  create: (sql: Sql): void => {
    for (const table of TABLES) sql.run(table)
  },
} as const
