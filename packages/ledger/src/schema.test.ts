import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { createFirstTables } from './first-tables.ts'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Schema } from './schema.ts'
import { Spots } from './spots.ts'
import { Column, onlyRow, type Sql } from './sql.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const [met, asked, taken] = [now - 5000, now - 4000, now - 3000]

const vocabulary = JSON.stringify({ users: 'visits', steps: ['/start'] })

const open = (sql: Sql) => Ledger.open(sql, { atHome: false })

const newLedger = (): Sql => {
  const sql = memory()
  open(sql).publish(vocabulary, now)
  return sql
}

/** A block of a source map as it is kept, whose only place is in this file. */
const blockOf = (file: string) =>
  JSON.stringify({ files: [file], runs: [[file.includes('far') ? 9 : 1, 1, 0, 7]] })

/** The tables of what the makers measure, and those of the face and the steps, which came last. */
const AFTER_LINES = [
  'known_events',
  'left_events',
  'left_out',
  'rounds',
  'measurements',
  'measured',
  'face',
  'steps_called',
  'closings',
  'reports',
  'answers',
  'report_pictures',
  'report_points',
  'notes',
  'note_signals',
]

/** What came with numbers 19, 27 and 30, to tables that were there before. */
const dropLaterColumns = (sql: Sql): void => {
  sql.run(`DROP INDEX tasks_by_report`)
  sql.run(`ALTER TABLE tasks DROP COLUMN report`)
  sql.run(`ALTER TABLE whys DROP COLUMN measured`)
  sql.run(`ALTER TABLE about DROP COLUMN autofix`)
}

/** The tables that came with log lines, and after them. */
const OF_LINES = [
  ...AFTER_LINES,
  'sources',
  'code_folder',
  'line_minutes',
  'line_quarters',
  'line_hours',
  'faults',
  'not_kept',
  'batches',
]

/** Takes away what came since number 9, and puts the table of the source maps back. */
const withOlderMaps = (sql: Sql): void => {
  for (const table of [...OF_LINES, 'names', 'earlier', 'former_words', 'maps', 'mapped', 'blocks'])
    sql.run(`DROP TABLE ${table}`)
  dropLaterColumns(sql)
  sql.run(`CREATE TABLE maps (version TEXT NOT NULL, file TEXT NOT NULL, line INTEGER NOT NULL,
    column INTEGER NOT NULL, block TEXT NOT NULL, put INTEGER NOT NULL,
    PRIMARY KEY (version, file, line, column))`)
}

/** Three problems, of which one is only counted, and three tasks: two that wait and one that was taken. */
const oldestLedger = (): Sql => {
  const sql = memory()
  createFirstTables(sql)
  sql.run(`INSERT INTO about VALUES (1, ?, ?)`, vocabulary, met)
  sql.run(
    `INSERT INTO problems VALUES
      (1, 'browser', '/start', 'one', ?1, 0), (2, 'browser', '/start', 'two', ?1, 1),
      (3, 'browser', '/start', 'three', ?1, 0)`,
    met,
  )
  const put = (id: number, problem: number | null, task: Task) =>
    sql.run(
      `INSERT INTO tasks (id, problem, by_itself, task) VALUES (?, ?, 0, ?)`,
      id,
      problem,
      JSON.stringify(task),
    )
  const inHand: Task = {
    ...Task.put('repair', met + 1),
    state: 'in hand',
    agent: 'mender-1',
    since: taken,
    lastSign: now,
    question: null,
  }
  put(1, 1, Task.put('repair', met + 1))
  put(2, 3, inHand)
  put(3, null, Task.put('why', asked + 1))
  sql.run(`INSERT INTO acts VALUES (2, 0, ?, ?)`, taken, JSON.stringify({ does: 'take' }))
  sql.run(`INSERT INTO acts VALUES (2, 1, ?, ?)`, now, JSON.stringify({ does: 'alive' }))
  sql.run(`INSERT INTO whys VALUES (3, '1/errors', 7, ?)`, asked)
  return sql
}

/** What the tables hold, however they came about: neither the order of the columns, nor a default. */
const shapeOf = (sql: Sql) => {
  const things = sql.run(
    `SELECT name, type, sql FROM sqlite_master WHERE sql NOT NULL ORDER BY name`,
  )
  return things.map((thing) => {
    const [name, type] = [Column.text(thing, 'name'), Column.text(thing, 'type')]
    if (type === 'index') return [name, Column.text(thing, 'sql').replaceAll(/\s+/g, ' ')]
    const columns = sql.run(
      `SELECT name, type, "notnull", pk FROM pragma_table_info(?) ORDER BY name`,
      name,
    )
    return [name, columns]
  })
}

// docs/specs/003-system-architecture/architecture.md, "When the tables change"
describe('the tables of an older Reflex', () => {
  it('become those of a new one', () => {
    const sql = oldestLedger()

    expect(open(sql).updated()).toEqual({ from: 1, to: 33 })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
    expect(open(sql).updated()).toBeNull()
  })

  it('lose nothing of what they hold', () => {
    const sql = oldestLedger()
    const kept = open(sql).kept()

    expect(sql.run(`SELECT number, only_counted FROM problems`)).toEqual([
      { number: 1, only_counted: null },
      { number: 2, only_counted: met },
      { number: 3, only_counted: null },
    ])
    expect(sql.run(`SELECT id, problem, put, told FROM tasks`)).toEqual([
      { id: 1, problem: 1, put: met + 1, told: null },
      { id: 2, problem: 3, put: taken, told: null },
      { id: 3, problem: null, put: asked, told: null },
    ])
    expect(kept?.untold().map(({ id }) => id)).toEqual([1, 3])
    expect(sql.run(`SELECT began FROM about`)).toEqual([{ began: met }])
  })

  it.each([
    [2, `ALTER TABLE tasks DROP COLUMN told`],
    [3, `SELECT 1`],
  ])('are told apart where they have no number: %i', (from, before) => {
    const sql = newLedger()
    for (const table of [
      ...OF_LINES,
      'tables',
      'messages',
      'seen_on',
      'spots',
      'maps',
      'mapped',
      'blocks',
      'former_words',
      'earlier',
      'names',
    ])
      sql.run(`DROP TABLE ${table}`)
    dropLaterColumns(sql)
    sql.run(before)

    expect(open(sql).updated()).toEqual({ from, to: 33 })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
  })

  it('get what they lack, and no more', () => {
    const sql = newLedger()
    for (const table of ['messages', 'seen_on']) sql.run(`DROP TABLE ${table}`)
    sql.run(`UPDATE tables SET number = 5`)
    withOlderMaps(sql)

    expect(open(sql).updated()).toEqual({ from: 5, to: 33 })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
  })

  it('give an unknown error its file when all of its errors came from there, and only then', () => {
    const sql = newLedger()
    for (const table of ['messages', 'problems']) sql.run(`DROP TABLE ${table}`)
    sql.run(`CREATE TABLE problems (number INTEGER PRIMARY KEY, place TEXT NOT NULL, step TEXT NOT NULL,
      words TEXT NOT NULL, first INTEGER NOT NULL, only_counted INTEGER, UNIQUE (place, step, words))`)
    sql.run(`CREATE INDEX problems_by_first ON problems (place, first)`)
    sql.run(`UPDATE tables SET number = 6`)
    withOlderMaps(sql)
    const spots = [
      [
        'all from one file',
        '',
        [
          ['src/a.ts', 1],
          ['src/a.ts', 2],
        ],
        3,
      ],
      ['one from nobody knows where', '', [['src/a.ts', 2]], 3],
      [
        'from two files',
        '',
        [
          ['src/a.ts', 1],
          ['src/b.ts', 2],
        ],
        3,
      ],
      ['from a package', '', [['node_modules/react/index.js', 3]], 3],
      ['with known words', 'words', [['src/a.ts', 3]], 3],
      ['without a spot', '', [], 3],
    ] as const
    for (const [nth, [step, words, from, came]] of spots.entries()) {
      sql.run(`INSERT INTO problems VALUES (?, 'browser', ?, ?, 7, NULL)`, nth + 1, step, words)
      sql.run(
        `INSERT INTO errors VALUES (?1, '1.0.0', 0, 1), (?1, '1.0.0', 9, 2), (?1, '1.0.1', 9, ?2)`,
        nth + 1,
        came - 2,
      )
      for (const [line, [file, many]] of from.entries())
        sql.run(`INSERT INTO spots VALUES (?, '1.0.0', ?, ?, ?, 9)`, nth + 1, file, line, many)
    }

    expect(open(sql).updated()).toEqual({ from: 6, to: 33 })
    expect(sql.run(`SELECT number, step, file, first FROM problems`)).toEqual(
      spots.map(([step], nth) => ({
        number: nth + 1,
        step,
        file: nth === 0 ? 'src/a.ts' : '',
        first: 7,
      })),
    )
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
  })

  it('say project where they said product, and repository where they said project', () => {
    const sql = newLedger()
    const words = ["can't load [file]", 'no such [file]', 'a "product" is gone']
    const older = {
      users: 'projects',
      steps: ['/projects'],
      sentences: [
        { words: words[0], owner: 'product', means: 'A product is gone.' },
        { words: words[1], owner: 'user' },
        { words: words[2], owner: 'product' },
      ],
    }
    sql.run(`UPDATE about SET vocabulary = ?`, JSON.stringify(older, null, 2))
    sql.run(`INSERT INTO tallies VALUES (9, 'projects', '', x'01'), (9, 'folders', '', x'02')`)
    sql.run(`DROP TABLE messages`)
    sql.run(`UPDATE tables SET number = 7`)
    withOlderMaps(sql)

    expect(open(sql).updated()).toEqual({ from: 7, to: 33 })
    expect(
      JSON.parse(Column.text(onlyRow(sql.run(`SELECT vocabulary FROM about`)), 'vocabulary')),
    ).toEqual({
      users: 'repositories',
      steps: ['/projects'],
      sentences: [
        { words: words[0], owner: 'project', means: 'A product is gone.' },
        { words: words[1], owner: 'user' },
        { words: words[2], owner: 'project' },
      ],
    })
    expect(sql.run(`SELECT counted FROM tallies ORDER BY seen`)).toEqual([
      { counted: 'repositories' },
      { counted: 'folders' },
    ])
  })

  it('keep every source map, for each file of its version', () => {
    const sql = newLedger()
    withOlderMaps(sql)
    sql.run(`UPDATE tables SET number = 9`)
    sql.run(
      `INSERT INTO maps VALUES ('1.0.0', 'a.js', 1, 1, ?1, 5), ('1.0.0', 'a.js', 9, 1, ?2, 5),
        ('1.0.0', 'x/b.js', 1, 1, ?3, 6), ('1.0.1', 'a.js', 1, 1, ?3, 7)`,
      ...['src/a.ts', 'src/far.ts', 'src/b.ts'].map(blockOf),
    )

    expect(open(sql).updated()).toEqual({ from: 9, to: 33 })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
    expect(sql.run(`SELECT version, put FROM maps`)).toEqual([
      { version: '1.0.0', put: 6 },
      { version: '1.0.1', put: 7 },
    ])
    const { find } = Spots.in(sql)
    const from = (version: string, file: string, line = 1) =>
      find(version, [{ file, line, column: 4 }])?.file
    expect([from('1.0.0', 'a.js'), from('1.0.0', 'a.js', 9), from('1.0.0', 'x/b.js')]).toEqual([
      'src/a.ts',
      'src/far.ts',
      'src/b.ts',
    ])
    expect([from('1.0.1', 'a.js'), from('1.0.1', 'x/b.js')]).toEqual(['src/b.ts', undefined])
  })

  it('know who did it by each hour where only one kind of them did', () => {
    const sql = newLedger()
    for (const table of [...OF_LINES, 'names', 'earlier']) sql.run(`DROP TABLE ${table}`)
    dropLaterColumns(sql)
    sql.run(`CREATE TABLE earlier (day INTEGER NOT NULL, category TEXT NOT NULL, action TEXT NOT NULL,
      type TEXT NOT NULL, hour INTEGER NOT NULL, came INTEGER NOT NULL,
      PRIMARY KEY (day, category, action, type, hour)) WITHOUT ROWID`)
    sql.run(`UPDATE tables SET number = 11`)
    sql.run(`INSERT INTO events VALUES (7, 'ticket', 'buy', '', 5, 0, 0, 2),
      (7, 'ticket', 'print', '', 0, 6, 0, 0), (7, 'ticket', 'give back', '', 0, 0, 7, 0),
      (7, 'ticket', 'check', '', 1, 0, 8, 0)`)
    sql.run(`INSERT INTO earlier VALUES (7, 'ticket', 'buy', '', 9, 2), (7, 'ticket', 'print', '', 9, 3),
      (7, 'ticket', 'give back', '', 9, 4), (7, 'ticket', 'check', '', 8, 0),
      (7, 'ticket', 'check', '', 9, 5)`)

    expect(open(sql).updated()).toEqual({ from: 11, to: 33 })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
    expect(sql.run(`SELECT action, hour, person, pipeline, agent FROM earlier`)).toEqual([
      { action: 'buy', hour: 9, person: 2, pipeline: 0, agent: 0 },
      { action: 'check', hour: 8, person: 0, pipeline: 0, agent: 0 },
      { action: 'give back', hour: 9, person: 0, pipeline: 0, agent: 4 },
      { action: 'print', hour: 9, person: 0, pipeline: 3, agent: 0 },
    ])
  })

  it('stay as they were when a change fails half-way', () => {
    const sql = oldestLedger()
    const before = shapeOf(sql)
    const failing: Sql = {
      ...sql,
      run: (statement, ...values) => {
        if (statement.includes('COLUMN told')) throw new Error('disk full')
        return sql.run(statement, ...values)
      },
    }

    expect(() => open(failing)).toThrow('disk full')
    expect(shapeOf(sql)).toEqual(before)
    expect(open(sql).updated()).toEqual({ from: 1, to: 33 })
  })
})

describe('the tables of this Reflex', () => {
  it('are left alone, and so is a ledger that has none yet', () => {
    const sql = newLedger()

    expect(open(sql).updated()).toBeNull()
    expect(open(memory()).updated()).toBeNull()
    expect(Schema.update(sql)).toBeNull()
  })
})

describe('the folder of the code in an older Reflex', () => {
  it.each([
    [`'/code'`, ['/code']],
    ['NULL', []],
  ])('is the first of its folders: %s', (folder, folders) => {
    const sql = newLedger()
    for (const table of AFTER_LINES) sql.run(`DROP TABLE ${table}`)
    dropLaterColumns(sql)
    sql.run(`ALTER TABLE code_folder RENAME COLUMN folders TO folder`)
    sql.run(`INSERT INTO code_folder VALUES (1, ${folder}, 'zed')`)
    sql.run(`UPDATE tables SET number = 16`)

    expect(open(sql).updated()).toEqual({ from: 16, to: 33 })
    expect(open(sql).kept()?.logs.sources.home()).toEqual({ folders, editor: 'zed' })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
  })
})

describe('the reports of before number 31', () => {
  it('need somebody once nobody answered or left them, and once they came back', () => {
    const sql = newLedger()
    for (const statement of [
      `DROP INDEX reports_that_need`,
      `DROP INDEX reports_by_lead`,
      `DROP INDEX reports_by_problem`,
      ...['joined', 'problem', 'is_new'].map((one) => `ALTER TABLE reports DROP COLUMN ${one}`),
      `ALTER TABLE answers DROP COLUMN undone`,
      `ALTER TABLE reports DROP COLUMN needs`,
      `INSERT INTO reports (number, id, at, changed, reporter, known, words, left_at) VALUES
        (1, 'a', 5, 5, 'u', 1, '{}', NULL), (2, 'b', 5, 5, 'u', 1, '{}', 5), (3, 'c', 5, 5, 'u', 1, '{}', NULL),
        (4, 'd', 5, 5, 'u', 1, '{}', NULL)`,
      `INSERT INTO answers (report, nth, at, out, words, points, stars, said) VALUES
        (3, 1, 5, 5, 'Now it does.', 1, 5, 'Yes.'), (4, 1, 5, 5, 'Now it does.', 1, 1, 'No.')`,
      `DROP TABLE notes`,
      `DROP TABLE note_signals`,
      `UPDATE tables SET number = 30`,
    ])
      sql.run(statement)

    expect(open(sql).updated()).toEqual({ from: 30, to: 33 })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
    expect(sql.run(`SELECT number, needs FROM reports ORDER BY number`)).toEqual([
      { number: 1, needs: 1 },
      { number: 2, needs: 0 },
      { number: 3, needs: 0 },
      { number: 4, needs: 1 },
    ])
  })
})

describe('the tables of a newer Reflex', () => {
  it('are refused, and left as they are', () => {
    const sql = newLedger()
    sql.run(`UPDATE tables SET number = 34`)

    expect(() => open(sql)).toThrow(
      'these tables are number 34, of a newer Reflex: this one knows none above 33',
    )
    expect(sql.run(`SELECT number FROM tables`)).toEqual([{ number: 34 }])
  })
})

describe('the log lines of an older Reflex', () => {
  it('stay, with their words and their counts, and without a fault', () => {
    const sql = newLedger()
    const day = 20_812
    const at = day * 86_400_000 + 5000
    for (const table of OF_LINES) sql.run(`DROP TABLE ${table}`)
    dropLaterColumns(sql)
    for (const statement of [
      `CREATE TABLE lines_${day} (number INTEGER PRIMARY KEY, at INTEGER NOT NULL, level TEXT NOT NULL,
        source TEXT NOT NULL, line TEXT NOT NULL)`,
      `CREATE INDEX sources_${day} ON lines_${day} (source)`,
      `CREATE INDEX grave_${day} ON lines_${day} (number) WHERE level IN ('warn', 'error')`,
      `CREATE VIRTUAL TABLE words_${day} USING fts5(
        line, content = 'lines_${day}', content_rowid = 'number', tokenize = 'trigram', detail = none)`,
      `CREATE TRIGGER index_${day} AFTER INSERT ON lines_${day} BEGIN
        INSERT INTO words_${day} (rowid, line) VALUES (new.number, new.line);
      END`,
      `UPDATE tables SET number = 13`,
    ])
      sql.run(statement)
    const levels = ['debug', 'info', 'warn', 'error']
    for (const [nth, level] of levels.entries()) {
      const number = Math.floor(at / 1000) * 1_000_000 + nth
      sql.run(
        `INSERT INTO lines_${day} VALUES (?, ?, ?, 'api', ?)`,
        number,
        at,
        level,
        `a ${level} came`,
      )
    }

    const logs = open(sql).kept()?.logs
    const chosen = { levels: [], from: ['api'], notFrom: [], since: null, until: null, fields: [] }
    const page = { olderThan: null, newerThan: null, most: 10 }
    const time = { since: at - 5000, stretch: 60_000, many: 60 }

    expect(logs?.find({ ...chosen, ...page, words: null }).lines.map(({ level }) => level)).toEqual(
      levels,
    )
    expect(logs?.find({ ...chosen, ...page, words: 'warn came' }).lines).toMatchObject([
      { line: 'a warn came', from: 'api', fault: null },
    ])
    expect(logs?.counted(chosen, time, at)).toMatchObject({
      levels: { debug: 1, info: 1, warn: 1, error: 1 },
      lastLine: at,
    })
  })
})
