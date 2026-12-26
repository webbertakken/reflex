import type { Sql } from './sql.ts'

/**
 * What a ledger keeps: docs/specs/003-system-architecture/architecture.md, "What is kept".
 *
 * Runs and errors are totals: how many there had been by the end of a stretch. A stretch begins with
 * each hour, and with each new problem of a place: so what ran since then is one subtraction.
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
  `CREATE INDEX versions_by_heard ON versions (place, heard)`,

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

  `CREATE TABLE problems (
    number INTEGER PRIMARY KEY,
    place TEXT NOT NULL,
    step TEXT NOT NULL,
    words TEXT NOT NULL, -- empty for an unknown error
    first INTEGER NOT NULL, -- when its first error came
    only_counted INTEGER, -- when a person chose not to have it repaired, for as long as that holds
    UNIQUE (place, step, words)
  )`,
  `CREATE INDEX problems_by_first ON problems (place, first)`,

  `CREATE TABLE errors (
    problem INTEGER NOT NULL,
    version TEXT NOT NULL,
    began INTEGER NOT NULL, -- when the stretch did; 0 for all that is too long ago to be kept
    came INTEGER NOT NULL,
    PRIMARY KEY (problem, version, began)
  ) WITHOUT ROWID`,
  `CREATE INDEX errors_by_age ON errors (began)`,

  `CREATE TABLE ran_on (
    problem INTEGER NOT NULL,
    platform TEXT NOT NULL,
    version TEXT NOT NULL, -- empty where it is not known
    came INTEGER NOT NULL,
    last INTEGER NOT NULL, -- when its last error came
    PRIMARY KEY (problem, platform, version)
  ) WITHOUT ROWID`,

  `CREATE TABLE tasks (
    id INTEGER PRIMARY KEY,
    problem INTEGER, -- that it repairs; none has a why
    put INTEGER NOT NULL, -- when it went onto the queue
    by_itself INTEGER NOT NULL, -- 1 when its kind of repair had the trust to go without a person
    task TEXT NOT NULL, -- as it stands, in JSON
    proven INTEGER, -- when its repair was found proven
    expected REAL, -- how many errors were to be expected by then
    failed INTEGER, -- when an error came in spite of it
    told INTEGER -- when whoever listens was told that it is new
  )`,
  `CREATE INDEX tasks_by_problem ON tasks (problem)`,
  `CREATE INDEX tasks_to_judge ON tasks (id) 
    WHERE proven IS NULL AND failed IS NULL AND problem IS NOT NULL`,

  `CREATE TABLE whys (
    id INTEGER PRIMARY KEY, -- of its task
    fact TEXT NOT NULL, -- its address
    value REAL NOT NULL -- of the fact, when somebody asked
  )`,
  `CREATE INDEX whys_by_fact ON whys (fact)`,

  `CREATE TABLE acts (
    task INTEGER NOT NULL,
    nth INTEGER NOT NULL,
    at INTEGER NOT NULL,
    act TEXT NOT NULL, -- in JSON
    PRIMARY KEY (task, nth)
  ) WITHOUT ROWID`,

  `CREATE TABLE trusts (
    kind TEXT PRIMARY KEY, -- of repair
    trust TEXT NOT NULL -- in JSON
  ) WITHOUT ROWID`,
]

export const Schema = {
  isThere: (sql: Sql): boolean =>
    sql.run(`SELECT 1 FROM sqlite_master WHERE name = 'about'`).length > 0,

  create: (sql: Sql): void => {
    for (const table of TABLES) sql.run(table)
  },
} as const
