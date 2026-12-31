import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { AsJson } from './as-json.ts'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Column } from './sql.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const vocabulary = JSON.stringify({ users: 'repositories', steps: ['pull'], ways: { action: 9 } })

const open = () => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false })
  ledger.publish(vocabulary, now)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  return { sql, kept }
}

const tables = v.record(v.string(), v.array(v.record(v.string(), v.unknown())))

const read = (pieces: Iterable<string>) => v.parse(tables, JSON.parse([...pieces].join('')))

// docs/specs/014-accounts/accounts.md, "When it ends"
describe('all that is kept of a project, as JSON', () => {
  it('is every table as it is, without the source maps', () => {
    const { sql, kept } = open()
    const repository = { number: 7, way: 'action' }
    const run = { place: 'machine', version: '1.0.0', by: 'person', runs: 1, repository }
    kept.take(JSON.stringify({ ...run, errors: [{ step: 'pull' }] }), now)
    const block = { line: 0, column: 0, files: ['src/board.ts'], runs: [] }
    kept.keepMap('1.0.0', 'main.js', { digest: 'a', blocks: [block] }, now)

    const all = read(kept.asJson())

    expect(Object.keys(all)).toEqual(
      expect.arrayContaining([
        'about',
        'errors',
        'messages',
        'problems',
        'runs',
        'tables',
        'tasks',
      ]),
    )
    for (const table of ['maps', 'mapped', 'blocks']) expect(all).not.toHaveProperty(table)
    expect(all['about']).toEqual([{ only: 1, vocabulary, began: now, autofix: null }])
    expect(all['trusts']).toEqual([])
    expect(all['problems']).toMatchObject([{ number: 1, step: 'pull', first: now }])
    const [seen] = sql.run(`SELECT seen FROM tallies`).map((row) => Column.bytes(row, 'seen'))
    expect(Uint8Array.fromBase64(String(all['tallies']?.[0]?.['seen']))).toEqual(seen)
    expect(sql.run(`SELECT count(*) AS n FROM maps`)).toEqual([{ n: 1 }])
  })

  it('has one picture at a time, for each may have a megabyte', () => {
    const { sql } = open()
    for (const nth of [0, 1])
      sql.run(
        `INSERT INTO report_pictures (report, nth, at, type, source, bytes)
        VALUES (1, ?, 1, 'image/png', 'captured', ?)`,
        nth,
        new Uint8Array([nth]),
      )

    const pieces = [...AsJson.of(sql)]

    expect(read(pieces)['report_pictures']).toMatchObject([{ bytes: 'AA==' }, { bytes: 'AQ==' }])
    expect(pieces.filter((piece) => piece.includes('image/png'))).toHaveLength(2)
  })

  it('has each row once, however many there are and whatever is written in between', () => {
    const { sql } = open()
    const add = sql.run.bind(null, `INSERT INTO visitors (day, word, told) VALUES (?, ?, 1)`)
    for (let nth = 0; nth < 1200; nth += 1) add(nth % 3, `word-${nth}`)

    const pieces: string[] = []
    for (const piece of AsJson.of(sql)) {
      if (piece.includes('word-0"')) add(0, 'word')
      pieces.push(piece)
    }

    const words = read(pieces)['visitors']?.map(({ word }) => word)
    expect(words).toHaveLength(1200)
    expect(new Set(words).size).toBe(1200)
    expect(Math.max(...pieces.map((piece) => piece.length))).toBeLessThan(500 * 60)
  })
})
