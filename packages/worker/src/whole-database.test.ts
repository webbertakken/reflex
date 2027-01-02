import { Ledger, type Sql } from '@reflex/ledger'
import { memory } from '@reflex/ledger/memory'
import { describe, expect, it } from 'vitest'
import { now, visit, vocabulary } from './try-door.ts'
import { WholeDatabase } from './whole-database.ts'

const problemIn = (sql: Sql) => Ledger.open(sql, { atHome: false }).kept()?.whole(1, now)

const addRope = (sql: Sql) => sql.run(`INSERT INTO rope (length) VALUES (4) RETURNING number`)

const partsIn = (sql: Sql) =>
  sql.run(`SELECT type, name, sql FROM sqlite_master ORDER BY type, name`)

// docs/specs/003-system-architecture/architecture.md, "Where an object lives"
describe('a whole database', () => {
  it('tells the same once it is in another object', () => {
    const [here, there] = [memory(), memory()]
    const ledger = Ledger.open(here, { atHome: false })
    ledger.publish(JSON.stringify(vocabulary), now)
    const message = { ...visit, errors: [{ step: 'pull', words: 'no such file' }] }
    ledger.kept()?.take(JSON.stringify(message), now, 1000, true)
    WholeDatabase.into(there, WholeDatabase.of(here))

    expect(problemIn(there)).toMatchObject({ problem: { number: 1 } })
    expect(problemIn(there)).toEqual(problemIn(here))
    expect(WholeDatabase.of(there)).toEqual(WholeDatabase.of(here))
    expect(partsIn(there)).toEqual(partsIn(here))
  })

  it('never gives a number twice, also when the last one is gone', () => {
    const [here, there] = [memory(), memory()]
    here.run(`CREATE TABLE rope (number INTEGER PRIMARY KEY AUTOINCREMENT, length INTEGER)`)
    here.run(`CREATE INDEX rope_by_length ON rope (length)`)
    for (let nth = 0; nth < 3; nth++) addRope(here)
    here.run(`DELETE FROM rope WHERE number > 1`)
    WholeDatabase.into(there, WholeDatabase.of(here))

    expect(addRope(there)).toEqual([{ number: 4 }])
  })

  it('takes bytes as the runtime gives them', () => {
    const there = memory()
    const bytes = new Uint8Array([7, 0, 255])
    const made = 'CREATE TABLE map (bytes BLOB NOT NULL)'
    WholeDatabase.into(there, [{ name: 'map', made, rows: [{ bytes: bytes.buffer }] }])

    expect(there.run('SELECT bytes FROM map')).toEqual([{ bytes: bytes.buffer }])
  })

  it('leaves nothing behind when not all of it can be there', () => {
    const there = memory()
    const parts = [
      { name: 'rope', made: 'CREATE TABLE rope (length INTEGER NOT NULL)', rows: [{ length: 4 }] },
      { name: 'knot', made: 'CREATE TABLE knot (kind TEXT NOT NULL)', rows: [{ kind: null }] },
    ]

    expect(() => WholeDatabase.into(there, parts)).toThrow('NOT NULL')
    expect(WholeDatabase.of(there)).toEqual([])
  })
})
