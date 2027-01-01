import { linesWithoutCode } from './lines-without-code.ts'
import { linesWithoutFaults } from './lines-without-faults.ts'
import type { Sql } from './sql.ts'

/**
 * How the tables of an older ledger become those of `schema.ts`: the first is what makes number 2 of
 * number 1. None of them changes again once it is on `main`, for some ledgers have had it already.
 */
export const CHANGES: readonly (readonly (string | ((sql: Sql) => void))[])[] = [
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
  [
    // What makes a problem one of its kind cannot be changed in a table that is there.
    `ALTER TABLE problems RENAME TO older_problems`,
    `DROP INDEX problems_by_first`,
    `CREATE TABLE problems (
      number INTEGER PRIMARY KEY,
      place TEXT NOT NULL,
      step TEXT NOT NULL,
      words TEXT NOT NULL,
      file TEXT NOT NULL,
      first INTEGER NOT NULL,
      only_counted INTEGER,
      UNIQUE (place, step, words, file)
    )`,
    // An unknown error has the file of its problem when all of its errors are known to have come from there.
    `INSERT INTO problems (number, place, step, words, file, first, only_counted)
      SELECT number, place, step, words, CASE
        WHEN place = 'browser' AND words = ''
          AND (SELECT count(DISTINCT file) FROM spots WHERE problem = number) = 1
          AND NOT EXISTS (SELECT 1 FROM spots WHERE problem = number AND (
            file GLOB 'node_modules/*' OR file GLOB '*/node_modules/*'
            OR file GLOB 'webpack/*' OR file GLOB '../*'))
          AND (SELECT sum(came) FROM spots WHERE problem = number) =
            (SELECT sum(all_of_it) FROM (SELECT max(came) AS all_of_it FROM errors
              WHERE problem = number GROUP BY version))
        THEN (SELECT file FROM spots WHERE problem = number LIMIT 1)
        ELSE '' END, first, only_counted
      FROM older_problems`,
    `DROP TABLE older_problems`,
    `CREATE INDEX problems_by_first ON problems (place, first)`,
  ],
  [
    // What was a product is a project, and what was a project is a repository.
    `UPDATE tallies SET counted = 'repositories' WHERE counted = 'projects'`,
    `UPDATE about SET vocabulary = json_set(vocabulary, '$.users', 'repositories')
      WHERE json_extract(vocabulary, '$.users') = 'projects'`,
    `UPDATE about SET vocabulary = json_set(vocabulary, '$.sentences', json((
        SELECT json_group_array(CASE json_extract(value, '$.owner')
          WHEN 'product' THEN json_set(value, '$.owner', 'project')
          ELSE json(value) END)
        FROM (SELECT value FROM json_each(vocabulary, '$.sentences') ORDER BY key)
      ))) WHERE json_type(vocabulary, '$.sentences') = 'array'`,
  ],
  [
    `CREATE TABLE messages (
      kind TEXT NOT NULL,
      day INTEGER NOT NULL,
      came INTEGER NOT NULL DEFAULT 0,
      refused INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (kind, day)
    ) WITHOUT ROWID`,
  ],
  [
    // A source map is kept once, however many versions have it. Nobody knows the digest of an old one.
    `ALTER TABLE maps RENAME TO older_maps`,
    `CREATE TABLE maps (
      version TEXT PRIMARY KEY,
      files TEXT NOT NULL,
      put INTEGER NOT NULL
    ) WITHOUT ROWID`,
    `CREATE TABLE mapped (
      number INTEGER PRIMARY KEY,
      digest TEXT NOT NULL UNIQUE,
      blocks INTEGER NOT NULL
    )`,
    `CREATE TABLE blocks (
      mapped INTEGER NOT NULL,
      line INTEGER NOT NULL,
      column INTEGER NOT NULL,
      block TEXT NOT NULL,
      PRIMARY KEY (mapped, line, column)
    )`,
    `INSERT INTO mapped (digest, blocks)
      SELECT version || ' ' || file, count(*) FROM older_maps GROUP BY version, file`,
    `INSERT INTO blocks (mapped, line, column, block)
      SELECT number, line, column, block FROM older_maps
      JOIN mapped ON digest = version || ' ' || file`,
    `INSERT INTO maps (version, files, put)
      SELECT version, json_group_object(file, number), max(put)
      FROM (SELECT version, file, max(put) AS put FROM older_maps GROUP BY version, file)
      JOIN mapped ON digest = version || ' ' || file GROUP BY version`,
    `DROP TABLE older_maps`,
    `CREATE TABLE former_words (
      key TEXT PRIMARY KEY,
      word TEXT NOT NULL,
      gone INTEGER NOT NULL
    ) WITHOUT ROWID`,
  ],
  [
    `CREATE TABLE earlier (
      day INTEGER NOT NULL,
      category TEXT NOT NULL,
      action TEXT NOT NULL,
      type TEXT NOT NULL,
      hour INTEGER NOT NULL,
      came INTEGER NOT NULL,
      PRIMARY KEY (day, category, action, type, hour)
    ) WITHOUT ROWID`,
  ],
  [
    // Who did it is certain where one kind of them did it all day. Of the others nobody can tell.
    `ALTER TABLE earlier RENAME TO older_earlier`,
    `CREATE TABLE earlier (
      day INTEGER NOT NULL,
      category TEXT NOT NULL,
      action TEXT NOT NULL,
      type TEXT NOT NULL,
      hour INTEGER NOT NULL,
      person INTEGER NOT NULL,
      pipeline INTEGER NOT NULL,
      agent INTEGER NOT NULL,
      PRIMARY KEY (day, category, action, type, hour)
    ) WITHOUT ROWID`,
    `INSERT INTO earlier (day, category, action, type, hour, person, pipeline, agent)
      SELECT day, category, action, type, hour,
        iif(person > 0, came, 0), iif(pipeline > 0, came, 0), iif(agent > 0, came, 0)
      FROM older_earlier JOIN events USING (day, category, action, type)
      WHERE came = 0 OR (person > 0) + (pipeline > 0) + (agent > 0) = 1`,
    `DROP TABLE older_earlier`,
  ],
  [`CREATE TABLE names (only INTEGER PRIMARY KEY CHECK (only = 1), names TEXT NOT NULL)`],
  [
    `CREATE TABLE sources (
      number INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      lasting INTEGER NOT NULL,
      last INTEGER NOT NULL
    )`,
    `CREATE TABLE code_folder (only INTEGER PRIMARY KEY CHECK (only = 1), folder TEXT)`,
    `CREATE TABLE line_minutes (
      at INTEGER NOT NULL,
      source INTEGER NOT NULL,
      level INTEGER NOT NULL,
      fault INTEGER NOT NULL,
      came INTEGER NOT NULL,
      PRIMARY KEY (at, source, level, fault)
    ) WITHOUT ROWID`,
    `CREATE INDEX line_minutes_by_fault ON line_minutes (fault, at) WHERE fault > 0`,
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
    linesWithoutFaults,
  ],
  [`ALTER TABLE code_folder ADD COLUMN editor TEXT NOT NULL DEFAULT 'vscode'`, linesWithoutCode],
  [
    `CREATE TABLE line_quarters (
      at INTEGER NOT NULL,
      source INTEGER NOT NULL,
      level INTEGER NOT NULL,
      fault INTEGER NOT NULL,
      came INTEGER NOT NULL,
      PRIMARY KEY (at, source, level, fault)
    ) WITHOUT ROWID`,
    `CREATE INDEX line_quarters_by_fault ON line_quarters (fault, at) WHERE fault > 0`,
    `INSERT INTO line_quarters SELECT at - at % 900000 AS quarter, source, level, fault, sum(came)
      FROM line_minutes GROUP BY quarter, source, level, fault`,
  ],
  [
    `ALTER TABLE code_folder RENAME COLUMN folder TO folders`,
    `UPDATE code_folder SET folders = CASE WHEN folders IS NULL THEN '[]' ELSE json_array(folders) END`,
  ],
  [
    `CREATE TABLE rounds (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      committed INTEGER NOT NULL,
      at INTEGER NOT NULL,
      pushed INTEGER NOT NULL,
      nth INTEGER,
      speed REAL,
      by TEXT,
      link TEXT,
      UNIQUE (name, at)
    )`,
    `CREATE INDEX rounds_in_order ON rounds (committed, at)`,
    `CREATE TABLE measurements (
      number INTEGER PRIMARY KEY,
      family TEXT NOT NULL,
      name TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE,
      unit TEXT,
      means TEXT,
      how TEXT,
      more INTEGER,
      last INTEGER NOT NULL,
      standing TEXT NOT NULL,
      UNIQUE (family, name)
    )`,
    `CREATE TABLE measured (
      measurement INTEGER NOT NULL,
      committed INTEGER NOT NULL,
      at INTEGER NOT NULL,
      round INTEGER NOT NULL,
      value REAL NOT NULL,
      side INTEGER NOT NULL,
      at_most REAL,
      at_least REAL,
      PRIMARY KEY (measurement, committed, at, round)
    ) WITHOUT ROWID`,
    `CREATE INDEX measured_by_round ON measured (round)`,
  ],
  [
    `ALTER TABLE whys ADD COLUMN measured TEXT`,
    `ALTER TABLE measurements ADD COLUMN later INTEGER`,
  ],
  [
    `CREATE TABLE face (only INTEGER PRIMARY KEY CHECK (only = 1), name TEXT NOT NULL, picture TEXT)`,
  ],
  [`CREATE TABLE steps_called (step TEXT PRIMARY KEY, name TEXT NOT NULL) WITHOUT ROWID`],
  [
    `CREATE TABLE closings (
      problem INTEGER NOT NULL,
      at INTEGER NOT NULL,
      version TEXT NOT NULL,
      came_back INTEGER,
      PRIMARY KEY (problem, at)
    ) WITHOUT ROWID`,
  ],
  [`ALTER TABLE steps_called ADD COLUMN harm TEXT`],
  [`ALTER TABLE steps_called ADD COLUMN outside_runs INTEGER`],
  // Of what a vocabulary has by now, the next one that is published writes it down.
  [`CREATE TABLE known_events (event TEXT PRIMARY KEY, since INTEGER NOT NULL) WITHOUT ROWID`],
  [
    `CREATE TABLE left_events (
      event TEXT PRIMARY KEY,
      at INTEGER NOT NULL,
      count INTEGER NOT NULL
    ) WITHOUT ROWID`,
  ],
  [`ALTER TABLE about ADD COLUMN autofix INTEGER`],
  [
    `CREATE TABLE left_out (
      kind TEXT NOT NULL,
      beside TEXT NOT NULL,
      day INTEGER NOT NULL,
      count INTEGER NOT NULL,
      last INTEGER NOT NULL,
      place TEXT NOT NULL,
      version TEXT NOT NULL,
      PRIMARY KEY (kind, beside, day)
    ) WITHOUT ROWID`,
  ],
  [
    `ALTER TABLE closings ADD COLUMN runs INTEGER`,
    `ALTER TABLE closings ADD COLUMN during INTEGER`,
    `ALTER TABLE closings ADD COLUMN opened INTEGER NOT NULL DEFAULT 0`,
  ],
  [
    `ALTER TABLE tasks ADD COLUMN report INTEGER`,
    `CREATE INDEX tasks_by_report ON tasks (report) WHERE report IS NOT NULL`,
    `CREATE TABLE reports (
      number INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT NOT NULL UNIQUE,
      at INTEGER NOT NULL,
      changed INTEGER NOT NULL,
      reporter TEXT NOT NULL,
      known INTEGER NOT NULL,
      version TEXT,
      words TEXT NOT NULL,
      left_at INTEGER
    )`,
    `CREATE INDEX reports_by_reporter ON reports (reporter, at)`,
    `CREATE TABLE answers (
      report INTEGER NOT NULL,
      nth INTEGER NOT NULL,
      at INTEGER NOT NULL,
      out INTEGER,
      words TEXT NOT NULL,
      version TEXT,
      points INTEGER NOT NULL,
      stars INTEGER,
      said TEXT,
      starred INTEGER,
      PRIMARY KEY (report, nth)
    ) WITHOUT ROWID`,
    `CREATE INDEX answers_that_wait ON answers (report) WHERE out IS NULL`,
    `CREATE TABLE report_pictures (
      report INTEGER NOT NULL,
      nth INTEGER NOT NULL,
      at INTEGER NOT NULL,
      type TEXT NOT NULL,
      source TEXT NOT NULL,
      bytes BLOB NOT NULL,
      PRIMARY KEY (report, nth)
    )`,
    `CREATE INDEX report_pictures_by_age ON report_pictures (at)`,
    `CREATE TABLE report_points (
      reporter TEXT NOT NULL,
      kind TEXT NOT NULL,
      points INTEGER NOT NULL,
      PRIMARY KEY (reporter, kind)
    ) WITHOUT ROWID`,
  ],
  [
    `ALTER TABLE reports ADD COLUMN needs INTEGER NOT NULL DEFAULT 1`,
    `UPDATE reports SET needs = 0 WHERE left_at IS NOT NULL
      OR EXISTS (SELECT 1 FROM answers WHERE report = number)`,
    `UPDATE reports SET needs = 1 WHERE left_at IS NULL
      AND (SELECT stars <= 2 AND said IS NOT NULL FROM answers
        WHERE report = number ORDER BY nth DESC LIMIT 1)`,
    `CREATE INDEX reports_that_need ON reports (number) WHERE needs = 1`,
  ],
  [
    `ALTER TABLE reports ADD COLUMN joined INTEGER`,
    `ALTER TABLE reports ADD COLUMN problem INTEGER`,
    `ALTER TABLE reports ADD COLUMN is_new INTEGER NOT NULL DEFAULT 0`,
    `CREATE INDEX reports_by_lead ON reports (joined) WHERE joined IS NOT NULL`,
    `CREATE INDEX reports_by_problem ON reports (problem) WHERE problem IS NOT NULL`,
    `ALTER TABLE answers ADD COLUMN undone INTEGER`,
  ],
  [
    `CREATE TABLE notes (
      number INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      at INTEGER NOT NULL,
      came INTEGER NOT NULL,
      kind TEXT NOT NULL,
      title TEXT,
      says TEXT NOT NULL,
      agent TEXT
    )`,
    `CREATE INDEX notes_by_time ON notes (at)`,
    `CREATE INDEX notes_by_kind ON notes (kind, at) WHERE kind <> ''`,
    `CREATE TABLE note_signals (
      signal TEXT NOT NULL,
      note INTEGER NOT NULL,
      PRIMARY KEY (signal, note)
    ) WITHOUT ROWID`,
    `CREATE INDEX signals_by_note ON note_signals (note)`,
  ],
]

/** The number of tables that do not know it: those of before number 4 are told apart by a column. */
export const numberBeforeThat = (sql: Sql): number => {
  const columns = new Set(sql.run(`PRAGMA table_info(tasks)`).map((column) => column['name']))
  if (columns.has('told')) return 3
  return columns.has('put') ? 2 : 1
}
