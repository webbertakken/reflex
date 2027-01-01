import { CHANGES, numberBeforeThat } from './changes.ts'
import { Column, onlyRow, type Sql } from './sql.ts'

/**
 * What a ledger keeps: docs/specs/003-system-architecture/architecture.md, "What is kept".
 *
 * Runs and errors are totals: how many there had been by the end of a stretch. A stretch begins with
 * each hour, and with each new problem of a place: so what ran since then is one subtraction.
 *
 * Whoever changes these adds how an older ledger comes to them, in `changes.ts`.
 */
const TABLES = [
  `CREATE TABLE tables (
    only INTEGER PRIMARY KEY CHECK (only = 1),
    number INTEGER NOT NULL
  )`,

  `CREATE TABLE about (
    only INTEGER PRIMARY KEY CHECK (only = 1),
    vocabulary TEXT NOT NULL,
    began INTEGER NOT NULL,
    autofix INTEGER -- since when each problem goes onto the queue by itself, or null
  )`,

  `CREATE TABLE former_words (
    key TEXT PRIMARY KEY, -- what tells it from every other one
    word TEXT NOT NULL, -- in JSON
    gone INTEGER NOT NULL -- when it left the vocabulary
  ) WITHOUT ROWID`,

  `CREATE TABLE known_events (
    event TEXT PRIMARY KEY, -- in JSON
    since INTEGER NOT NULL -- by when at the latest the vocabulary had it
  ) WITHOUT ROWID`,

  `CREATE TABLE left_out (
    kind TEXT NOT NULL, -- what the word is that stands on no list
    beside TEXT NOT NULL, -- the words before it that are on one, in JSON
    day INTEGER NOT NULL,
    count INTEGER NOT NULL,
    last INTEGER NOT NULL, -- when the last one came, and from where
    place TEXT NOT NULL,
    version TEXT NOT NULL,
    PRIMARY KEY (kind, beside, day)
  ) WITHOUT ROWID`,

  `CREATE TABLE left_events (
    event TEXT PRIMARY KEY, -- in JSON
    at INTEGER NOT NULL, -- when somebody said that it may stay as it is
    count INTEGER NOT NULL -- how often it came in the 24 hours until then
  ) WITHOUT ROWID`,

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

  `CREATE TABLE earlier (
    day INTEGER NOT NULL,
    category TEXT NOT NULL,
    action TEXT NOT NULL,
    type TEXT NOT NULL,
    hour INTEGER NOT NULL, -- of that day, in which it happened again
    person INTEGER NOT NULL, -- how often a person had done it on that day before this hour
    pipeline INTEGER NOT NULL,
    agent INTEGER NOT NULL,
    PRIMARY KEY (day, category, action, type, hour)
  ) WITHOUT ROWID`,

  `CREATE TABLE names (
    only INTEGER PRIMARY KEY CHECK (only = 1),
    names TEXT NOT NULL -- what the makers call the events, and their groups, as JSON
  )`,

  `CREATE TABLE face (
    only INTEGER PRIMARY KEY CHECK (only = 1),
    name TEXT NOT NULL, -- what people call the project
    picture TEXT -- in an address of its own, data:image/…
  )`,

  `CREATE TABLE steps_called (
    step TEXT PRIMARY KEY, -- without a slash at its end
    name TEXT NOT NULL, -- what the makers call it, or the one page that it is
    harm TEXT, -- what somebody cannot do when it goes wrong there, by the makers' word
    outside_runs INTEGER -- 1 where its errors come in no run, by the makers' word
  ) WITHOUT ROWID`,

  `CREATE TABLE visitors (
    day INTEGER NOT NULL,
    word TEXT NOT NULL,
    told INTEGER NOT NULL,
    PRIMARY KEY (day, word)
  ) WITHOUT ROWID`,

  `CREATE TABLE tallies (
    month INTEGER NOT NULL,
    counted TEXT NOT NULL, -- repositories or folders
    way TEXT NOT NULL, -- empty for all of them together
    seen BLOB NOT NULL,
    PRIMARY KEY (month, counted, way)
  ) WITHOUT ROWID`,

  `CREATE TABLE messages (
    kind TEXT NOT NULL, -- with key, without key, or the blocks of source maps
    day INTEGER NOT NULL,
    came INTEGER NOT NULL DEFAULT 0, -- and were taken
    refused INTEGER NOT NULL DEFAULT 0, -- for the month, or the day, had enough of them
    PRIMARY KEY (kind, day)
  ) WITHOUT ROWID`,

  `CREATE TABLE problems (
    number INTEGER PRIMARY KEY,
    place TEXT NOT NULL,
    step TEXT NOT NULL,
    words TEXT NOT NULL, -- empty for an unknown error
    file TEXT NOT NULL, -- of the makers, that tells an unknown error of a browser apart, or empty
    first INTEGER NOT NULL, -- when its first error came
    only_counted INTEGER, -- when a person chose not to have it repaired, for as long as that holds
    UNIQUE (place, step, words, file)
  )`,
  `CREATE INDEX problems_by_first ON problems (place, first)`,

  `CREATE TABLE closings (
    problem INTEGER NOT NULL,
    at INTEGER NOT NULL, -- when a person saw that it is over, or Reflex did
    version TEXT NOT NULL, -- the last one then, or the first one that ran without an error
    came_back INTEGER, -- when an error of that version, or of a later one, came
    runs INTEGER, -- how many runs without an error made Reflex close it, or null when a person did
    during INTEGER, -- in how many milliseconds those were
    opened INTEGER NOT NULL DEFAULT 0, -- 1 when no error came back, but a person opened it again
    PRIMARY KEY (problem, at)
  ) WITHOUT ROWID`,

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

  `CREATE TABLE seen_on (
    problem INTEGER NOT NULL,
    page TEXT NOT NULL, -- as the vocabulary has it
    came INTEGER NOT NULL,
    last INTEGER NOT NULL, -- when its last error came
    PRIMARY KEY (problem, page)
  ) WITHOUT ROWID`,

  `CREATE TABLE spots (
    problem INTEGER NOT NULL,
    version TEXT NOT NULL,
    file TEXT NOT NULL, -- of the makers
    line INTEGER NOT NULL,
    came INTEGER NOT NULL,
    last INTEGER NOT NULL, -- when its last error came
    PRIMARY KEY (problem, version, file, line)
  ) WITHOUT ROWID`,

  // A packed file is the same in many versions, so its source map is kept once.
  `CREATE TABLE maps (
    version TEXT PRIMARY KEY,
    files TEXT NOT NULL, -- in JSON: the number of the map of each packed file
    put INTEGER NOT NULL -- when the makers handed over the last of it
  ) WITHOUT ROWID`,
  `CREATE TABLE mapped (
    number INTEGER PRIMARY KEY,
    digest TEXT NOT NULL UNIQUE, -- of the map as it was handed over
    blocks INTEGER NOT NULL -- how many
  )`,
  `CREATE TABLE blocks (
    mapped INTEGER NOT NULL,
    line INTEGER NOT NULL, -- of the packed file, where this block begins
    column INTEGER NOT NULL,
    block TEXT NOT NULL, -- in JSON
    PRIMARY KEY (mapped, line, column)
  )`,

  `CREATE TABLE tasks (
    id INTEGER PRIMARY KEY,
    problem INTEGER, -- that it repairs; none has a why
    put INTEGER NOT NULL, -- when it went onto the queue
    by_itself INTEGER NOT NULL, -- 1 when it went without a person
    task TEXT NOT NULL, -- as it stands, in JSON
    proven INTEGER, -- when its repair was found proven
    expected REAL, -- how many errors were to be expected by then
    failed INTEGER, -- when an error came in spite of it
    told INTEGER, -- when whoever listens was told that it is new
    report INTEGER -- that it is to end; most have none
  )`,
  `CREATE INDEX tasks_by_problem ON tasks (problem)`,
  `CREATE INDEX tasks_by_report ON tasks (report) WHERE report IS NOT NULL`,
  `CREATE INDEX tasks_to_judge ON tasks (id) 
    WHERE proven IS NULL AND failed IS NULL AND problem IS NOT NULL`,

  `CREATE TABLE whys (
    id INTEGER PRIMARY KEY, -- of its task
    fact TEXT NOT NULL, -- its address
    value REAL NOT NULL, -- of the fact, when somebody asked
    measured TEXT -- then, in JSON, where it is about a measurement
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

  `CREATE TABLE sources (
    number INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    lasting INTEGER NOT NULL,
    last INTEGER NOT NULL
  )`,
  `CREATE TABLE code_folder (only INTEGER PRIMARY KEY CHECK (only = 1), folders TEXT, editor TEXT NOT NULL)`,
  `CREATE TABLE line_minutes (
    at INTEGER NOT NULL,
    source INTEGER NOT NULL,
    level INTEGER NOT NULL,
    fault INTEGER NOT NULL,
    came INTEGER NOT NULL,
    PRIMARY KEY (at, source, level, fault)
  ) WITHOUT ROWID`,
  `CREATE INDEX line_minutes_by_fault ON line_minutes (fault, at) WHERE fault > 0`,
  `CREATE TABLE line_quarters (
    at INTEGER NOT NULL,
    source INTEGER NOT NULL,
    level INTEGER NOT NULL,
    fault INTEGER NOT NULL,
    came INTEGER NOT NULL,
    PRIMARY KEY (at, source, level, fault)
  ) WITHOUT ROWID`,
  `CREATE INDEX line_quarters_by_fault ON line_quarters (fault, at) WHERE fault > 0`,
  `CREATE TABLE line_hours (
    at INTEGER NOT NULL,
    source INTEGER NOT NULL,
    level INTEGER NOT NULL,
    fault INTEGER NOT NULL,
    came INTEGER NOT NULL,
    PRIMARY KEY (at, source, level, fault)
  ) WITHOUT ROWID`,
  `CREATE INDEX line_hours_by_fault ON line_hours (fault, at) WHERE fault > 0`,
  `CREATE TABLE faults (
    number INTEGER PRIMARY KEY AUTOINCREMENT,
    key INTEGER NOT NULL UNIQUE,
    words TEXT NOT NULL,
    arose TEXT NOT NULL,
    row TEXT NOT NULL,
    level INTEGER NOT NULL,
    first INTEGER NOT NULL,
    last INTEGER NOT NULL,
    came INTEGER NOT NULL,
    resolved INTEGER,
    back INTEGER,
    ignored_until INTEGER,
    ignored_came INTEGER
  )`,
  `CREATE TABLE not_kept (
    day INTEGER NOT NULL,
    source INTEGER NOT NULL,
    kept INTEGER NOT NULL,
    lines INTEGER NOT NULL,
    PRIMARY KEY (day, source)
  ) WITHOUT ROWID`,
  `CREATE TABLE batches (sender TEXT PRIMARY KEY, number INTEGER NOT NULL) WITHOUT ROWID`,

  `CREATE TABLE rounds (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL, -- the commit
    committed INTEGER NOT NULL,
    at INTEGER NOT NULL,
    pushed INTEGER NOT NULL,
    nth INTEGER, -- which commit of the main branch it is
    speed REAL, -- beside the reference, which is 1
    by TEXT,
    link TEXT,
    UNIQUE (name, at)
  )`,
  `CREATE INDEX rounds_in_order ON rounds (committed, at)`,
  `CREATE TABLE measurements (
    number INTEGER PRIMARY KEY,
    family TEXT NOT NULL, -- its group
    name TEXT NOT NULL,
    path TEXT NOT NULL UNIQUE, -- its address within the page of all of them
    unit TEXT,
    means TEXT,
    how TEXT,
    more INTEGER, -- 1 when more of it is good, 0 when it is bad
    last INTEGER NOT NULL, -- when it was measured last
    standing TEXT NOT NULL, -- in JSON, as its rounds tell it
    later INTEGER, -- how often it was over when somebody chose to be asked later
    UNIQUE (family, name)
  )`,
  `CREATE TABLE measured (
    measurement INTEGER NOT NULL,
    committed INTEGER NOT NULL,
    at INTEGER NOT NULL,
    round INTEGER NOT NULL,
    value REAL NOT NULL,
    side INTEGER NOT NULL, -- -1 when it is only known to be under that, 1 when it is over
    at_most REAL,
    at_least REAL,
    PRIMARY KEY (measurement, committed, at, round)
  ) WITHOUT ROWID`,
  `CREATE INDEX measured_by_round ON measured (round)`,

  `CREATE TABLE reports (
    number INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE, -- made where it was written
    at INTEGER NOT NULL,
    changed INTEGER NOT NULL, -- when something of it was said last, by anybody
    reporter TEXT NOT NULL,
    known INTEGER NOT NULL, -- 1 when its reporter was signed in
    version TEXT,
    words TEXT NOT NULL, -- all of it but the picture, in JSON
    left_at INTEGER, -- when a person chose to leave it
    needs INTEGER NOT NULL DEFAULT 1, -- 1 until it was answered, left or joined, and once it came back
    joined INTEGER, -- the report that it goes with
    problem INTEGER, -- the same of a problem
    is_new INTEGER NOT NULL DEFAULT 0 -- 1 when it told something that this did not
  )`,
  `CREATE INDEX reports_by_lead ON reports (joined) WHERE joined IS NOT NULL`,
  `CREATE INDEX reports_by_problem ON reports (problem) WHERE problem IS NOT NULL`,
  `CREATE INDEX reports_that_need ON reports (number) WHERE needs = 1`,
  `CREATE INDEX reports_by_reporter ON reports (reporter, at)`,
  `CREATE TABLE answers (
    report INTEGER NOT NULL,
    nth INTEGER NOT NULL,
    at INTEGER NOT NULL,
    out INTEGER, -- since when its reporter can read it, or null until its version is out
    words TEXT NOT NULL,
    version TEXT, -- null for what will not be done
    points INTEGER NOT NULL,
    stars INTEGER, -- of its reporter, with what they said and when
    said TEXT,
    starred INTEGER,
    undone INTEGER, -- when an error of its problem came in spite of it
    PRIMARY KEY (report, nth)
  ) WITHOUT ROWID`,
  `CREATE INDEX answers_that_wait ON answers (report) WHERE out IS NULL`,
  `CREATE TABLE report_pictures (
    report INTEGER NOT NULL,
    nth INTEGER NOT NULL, -- of the answer that it goes with, or 0 for that of the reporter
    at INTEGER NOT NULL,
    type TEXT NOT NULL,
    source TEXT NOT NULL, -- captured or uploaded
    bytes BLOB NOT NULL,
    PRIMARY KEY (report, nth)
  )`,
  `CREATE INDEX report_pictures_by_age ON report_pictures (at)`,
  `CREATE TABLE report_points (
    reporter TEXT NOT NULL,
    kind TEXT NOT NULL,
    points INTEGER NOT NULL, -- of the reports that are not kept any more
    PRIMARY KEY (reporter, kind)
  ) WITHOUT ROWID`,

  `CREATE TABLE notes (
    number INTEGER PRIMARY KEY,
    id TEXT NOT NULL UNIQUE, -- that its writer gave it
    at INTEGER NOT NULL, -- when it was written
    came INTEGER NOT NULL,
    kind TEXT NOT NULL, -- lesson, idea, left or said, and empty for what was done
    title TEXT,
    says TEXT NOT NULL,
    agent TEXT -- null of a person
  )`,
  `CREATE INDEX notes_by_time ON notes (at)`,
  `CREATE INDEX notes_by_kind ON notes (kind, at) WHERE kind <> ''`,
  `CREATE TABLE note_signals (
    signal TEXT NOT NULL, -- its address behind the project, such as 51
    note INTEGER NOT NULL,
    PRIMARY KEY (signal, note)
  ) WITHOUT ROWID`,
  `CREATE INDEX signals_by_note ON note_signals (note)`,
]

const NEWEST = CHANGES.length + 1

const isThere = (sql: Sql, table: string): boolean =>
  sql.run(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`, table).length > 0

const numberOf = (sql: Sql): number =>
  isThere(sql, 'tables')
    ? Column.number(onlyRow(sql.run(`SELECT number FROM tables`)), 'number')
    : numberBeforeThat(sql)

const nowAtNewest = (sql: Sql): void => {
  sql.run(
    `INSERT INTO tables (only, number) VALUES (1, ?)
    ON CONFLICT DO UPDATE SET number = excluded.number`,
    NEWEST,
  )
}

export type Updated = { readonly from: number; readonly to: number }

export const Schema = {
  isThere: (sql: Sql): boolean => isThere(sql, 'about'),

  create: (sql: Sql): void => {
    for (const table of TABLES) sql.run(table)
    nowAtNewest(sql)
  },

  /** Brings the tables of an older Reflex up to date, or gives null when they are. */
  update: (sql: Sql): Updated | null => {
    const from = numberOf(sql)
    if (from === NEWEST) return null
    if (from > NEWEST) {
      throw new Error(
        `these tables are number ${from}, of a newer Reflex: this one knows none above ${NEWEST}`,
      )
    }

    sql.whole(() => {
      for (const change of CHANGES.slice(from - 1).flat()) {
        if (typeof change === 'string') sql.run(change)
        else change(sql)
      }
      nowAtNewest(sql)
    })
    return { from, to: NEWEST }
  },
} as const
