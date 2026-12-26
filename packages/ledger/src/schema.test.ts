import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { createFirstTables } from './first-tables.ts'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Schema } from './schema.ts'
import { Column, type Sql } from './sql.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const [met, asked, taken] = [now - 5000, now - 4000, now - 3000]

const vocabulary = JSON.stringify({ users: 'visits', steps: ['/start'] })

const open = (sql: Sql) => Ledger.open(sql, { atHome: false })

const newLedger = (): Sql => {
  const sql = memory()
  open(sql).publish(vocabulary, now)
  return sql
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

    expect(open(sql).updated()).toEqual({ from: 1, to: 6 })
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
    for (const table of ['tables', 'seen_on', 'spots', 'maps']) sql.run(`DROP TABLE ${table}`)
    sql.run(before)

    expect(open(sql).updated()).toEqual({ from, to: 6 })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
  })

  it('get what they lack, and no more', () => {
    const sql = newLedger()
    sql.run(`DROP TABLE seen_on`)
    sql.run(`UPDATE tables SET number = 5`)

    expect(open(sql).updated()).toEqual({ from: 5, to: 6 })
    expect(shapeOf(sql)).toEqual(shapeOf(newLedger()))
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
    expect(open(sql).updated()).toEqual({ from: 1, to: 6 })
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

describe('the tables of a newer Reflex', () => {
  it('are refused, and left as they are', () => {
    const sql = newLedger()
    sql.run(`UPDATE tables SET number = 7`)

    expect(() => open(sql)).toThrow(
      'these tables are number 7, of a newer Reflex: this one knows none above 6',
    )
    expect(sql.run(`SELECT number FROM tables`)).toEqual([{ number: 7 }])
  })
})
