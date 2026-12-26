import type { Sql } from './sql.ts'

/** The tables of number 1, for a test. They stay as they are, whatever changes in `schema.ts`. */
const FIRST_TABLES = [
  `CREATE TABLE about (
    only INTEGER PRIMARY KEY CHECK (only = 1),
    vocabulary TEXT NOT NULL,
    began INTEGER NOT NULL
  )`,

  `CREATE TABLE versions (
    place TEXT NOT NULL,
    name TEXT NOT NULL,
    came_out INTEGER NOT NULL,
    heard INTEGER NOT NULL,
    PRIMARY KEY (place, name)
  ) WITHOUT ROWID`,
  `CREATE INDEX versions_by_heard ON versions (place, heard)`,

  `CREATE TABLE runs (
    place TEXT NOT NULL,
    version TEXT NOT NULL,
    began INTEGER NOT NULL,
    person INTEGER NOT NULL,
    pipeline INTEGER NOT NULL,
    agent INTEGER NOT NULL,
    test INTEGER NOT NULL,
    last INTEGER NOT NULL,
    PRIMARY KEY (place, version, began)
  ) WITHOUT ROWID`,

  `CREATE TABLE events (
    day INTEGER NOT NULL,
    category TEXT NOT NULL,
    action TEXT NOT NULL,
    type TEXT NOT NULL,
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
    counted TEXT NOT NULL,
    way TEXT NOT NULL,
    seen BLOB NOT NULL,
    PRIMARY KEY (month, counted, way)
  ) WITHOUT ROWID`,

  `CREATE TABLE problems (
    number INTEGER PRIMARY KEY,
    place TEXT NOT NULL,
    step TEXT NOT NULL,
    words TEXT NOT NULL,
    first INTEGER NOT NULL,
    only_counted INTEGER NOT NULL DEFAULT 0,
    UNIQUE (place, step, words)
  )`,
  `CREATE INDEX problems_by_first ON problems (place, first)`,

  `CREATE TABLE errors (
    problem INTEGER NOT NULL,
    version TEXT NOT NULL,
    began INTEGER NOT NULL,
    came INTEGER NOT NULL,
    PRIMARY KEY (problem, version, began)
  ) WITHOUT ROWID`,
  `CREATE INDEX errors_by_age ON errors (began)`,

  `CREATE TABLE ran_on (
    problem INTEGER NOT NULL,
    platform TEXT NOT NULL,
    version TEXT NOT NULL,
    came INTEGER NOT NULL,
    last INTEGER NOT NULL,
    PRIMARY KEY (problem, platform, version)
  ) WITHOUT ROWID`,

  `CREATE TABLE tasks (
    id INTEGER PRIMARY KEY,
    problem INTEGER,
    by_itself INTEGER NOT NULL,
    task TEXT NOT NULL,
    proven INTEGER,
    expected REAL,
    failed INTEGER
  )`,
  `CREATE INDEX tasks_by_problem ON tasks (problem)`,
  `CREATE INDEX tasks_to_judge ON tasks (id)
    WHERE proven IS NULL AND failed IS NULL AND problem IS NOT NULL`,

  `CREATE TABLE whys (
    id INTEGER PRIMARY KEY,
    fact TEXT NOT NULL,
    value REAL NOT NULL,
    asked INTEGER NOT NULL
  )`,
  `CREATE INDEX whys_by_fact ON whys (fact)`,

  `CREATE TABLE acts (
    task INTEGER NOT NULL,
    nth INTEGER NOT NULL,
    at INTEGER NOT NULL,
    act TEXT NOT NULL,
    PRIMARY KEY (task, nth)
  ) WITHOUT ROWID`,

  `CREATE TABLE trusts (
    kind TEXT PRIMARY KEY,
    trust TEXT NOT NULL
  ) WITHOUT ROWID`,
]

export const createFirstTables = (sql: Sql): void => {
  for (const table of FIRST_TABLES) sql.run(table)
}
