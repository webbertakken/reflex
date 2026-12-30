import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Column } from './sql.ts'

const DAY = 86_400_000
const now = Date.parse('2026-12-26T10:00:00Z')
const looked = {
  chosen: { levels: [], from: [], notFrom: [] },
  time: { since: now - DAY, stretch: DAY / 24, many: 24 },
  around: { isWide: false, before: 1, after: 1 },
}

const open = () => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: true })
  ledger.publish('{"users":"visits"}', 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const write = (at: number, row: string) => {
    const logs = [{ at, level: 'error', from: 'api', line: 'Error: no berth\n  at /code/a.ts:7:1' }]
    const code = [{ file: '/code/a.ts', line: 7, first: 7, rows: [row] }]
    const message = { place: 'server', version: '1.0.4', by: 'person', logs, code }
    expect(kept.take(JSON.stringify(message), now)).toMatchObject({ counted: true })
  }
  const all = {
    since: null,
    until: null,
    words: null,
    fields: [],
    olderThan: null,
    newerThan: null,
  }
  return {
    ...kept,
    sql,
    write,
    numbers: () =>
      kept.logs.find({ ...looked.chosen, ...all, most: 10 }).lines.map(({ number }) => number),
  }
}

describe('the code of a line', () => {
  it('is what it was when the line was written, and stands on its page and on that of its fault', () => {
    const { logs, write, numbers } = open()
    logs.sources.tell({ lasting: [], folders: ['/code'], editor: 'zed' })
    write(now - 2000, 'moor()')
    write(now - 1000, 'moorAll()')
    const code = {
      folders: ['/code'],
      editor: 'zed',
      around: [{ file: '/code/a.ts', rows: ['moor()'] }],
    }

    expect(
      numbers().map(
        (number) =>
          logs.lineSeen(number, { isWide: false, before: 1, after: 1 }, now)?.code.around[0]?.rows,
      ),
    ).toEqual([['moor()'], ['moorAll()']])
    expect(logs.faultSeen(1, { ...looked, which: { is: 'first' } }, now)).toMatchObject({ code })
  })

  it('is kept once a day, and goes with that day', () => {
    const { sql, logs, write } = open()
    const tables = () =>
      sql
        .run(`SELECT name FROM sqlite_master WHERE name GLOB 'code_[0-9]*'`)
        .map((row) => Column.text(row, 'name'))
    write(now - 2 * DAY, 'moor()')
    write(now - 2 * DAY, 'moor()')
    write(now, 'moor()')
    const [older = '', newer = ''] = tables().toSorted()

    expect(sql.run(`SELECT rows FROM ${older}`)).toEqual([{ rows: 'moor()' }])
    logs.forget(now - DAY)
    expect(tables()).toEqual([newer])
  })

  it('is nothing for a fault without a line of its own', () => {
    const { logs, write } = open()
    write(now, 'moor()')

    expect(logs.faultSeen(1, { ...looked, which: { is: 'this', number: 3 } }, now)?.code).toEqual({
      folders: [],
      editor: 'vscode',
      around: [],
    })
  })
})
