import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import type { LogQuestion } from './logs.ts'
import { memory } from './memory.ts'
import { Column } from './sql.ts'

const SECOND = 1000
const DAY = 86_400 * SECOND

const now = Date.parse('2026-12-26T10:00:00Z')

const everything: LogQuestion = {
  since: null,
  until: null,
  levels: [],
  from: [],
  notFrom: [],
  words: null,
  fields: [],
  olderThan: null,
  newerThan: null,
  most: 100,
}

const open = (sql = memory()) => {
  const ledger = Ledger.open(sql, { atHome: true })
  ledger.publish('{"users":"visits"}', 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  return {
    ...kept,
    write: (at: number, line: string, about: object = {}) => {
      const logs = [{ at, level: 'info', from: 'api', line, ...about }]
      const message = { place: 'server', version: '1.0.4', by: 'person', logs }
      expect(kept.take(JSON.stringify(message), Math.max(at, now))).toMatchObject({ counted: true })
    },
    found: (question: Partial<LogQuestion> = {}) =>
      kept.logs.find({ ...everything, ...question }).lines.map(({ line }) => line),
  }
}

describe('log lines', () => {
  it('are kept as they came', () => {
    const { take, logs } = open()
    const line = { at: now - 3, level: 'error', from: 'api', line: "can't open /home/ada/a.txt" }
    const message = { place: 'server', version: '1.0.4', by: 'person', logs: [line] }
    take(JSON.stringify(message), now)

    expect(logs.find(everything)).toMatchObject({
      lines: [
        {
          ...line,
          fault: 1,
          part: null,
          fields: {},
          fieldsAt: null,
        },
      ],
      olderThan: null,
    })
  })

  it('stand in the order in which they were written, however they came', () => {
    const ledger = open()
    ledger.write(now - 5 * SECOND, 'third')
    ledger.write(now - 5 * SECOND + 1, 'fifth')
    ledger.write(now - DAY, 'first')
    ledger.write(now - 5 * SECOND, 'fourth')
    ledger.write(now - 6 * SECOND, 'second')
    ledger.write(now, 'sixth')

    expect(ledger.found()).toEqual(['first', 'second', 'third', 'fourth', 'fifth', 'sixth'])
  })

  it('keep that order within a second, whatever wrote them, in one message and in several', () => {
    const { take, logs } = open()
    const send = (lines: readonly (readonly [number, string])[]): void => {
      const all = lines.map(([at, from]) => ({
        at: now - SECOND + at,
        level: 'info',
        from,
        line: `${at}`,
      }))
      const message = { place: 'server', version: '1.0.4', by: 'person', logs: all }
      expect(take(JSON.stringify(message), now)).toMatchObject({ counted: true })
    }
    send([
      [10, 'api'],
      [20, 'web'],
      [40, 'web'],
      [30, 'api'],
      [60, 'api'],
    ])
    const page = (olderThan: number | null): readonly string[] => {
      const { lines, olderThan: next } = logs.find({ ...everything, olderThan, most: 2 })
      return [...(next === null ? [] : page(next)), ...lines.map(({ line }) => line)]
    }
    expect(page(null)).toEqual(['10', '20', '30', '40', '60'])

    send([[50, 'web']])
    const last = logs.find({ ...everything, most: 1 }).lines[0]?.number ?? 0
    const around = logs.around(last, { isWide: true, before: 5, after: 5 })
    expect(around?.lines.map(({ line }) => line)).toEqual(['10', '20', '30', '40', '50', '60'])
  })

  it('are found by when they were written, to the millisecond', () => {
    const ledger = open()
    for (const at of [now - DAY, now - 2, now - 1, now]) ledger.write(at, `${at - now}`)

    expect(ledger.found({ since: now - 1 })).toEqual(['-1', '0'])
    expect(ledger.found({ until: now - 1 })).toEqual([`${-DAY}`, '-2'])
    expect(ledger.found({ since: now - 2, until: now })).toEqual(['-2', '-1'])
  })

  it('are found by how grave they are, and by what wrote them', () => {
    const ledger = open()
    for (const level of ['debug', 'info', 'warn', 'error']) {
      ledger.write(now, `${level} of the api`, { level })
      ledger.write(now, `${level} of the web`, { level, from: 'web' })
    }

    expect(ledger.found({ levels: ['warn', 'error'] })).toEqual([
      'warn of the api',
      'warn of the web',
      'error of the api',
      'error of the web',
    ])
    expect(ledger.found({ levels: ['info', 'warn', 'error'], from: ['web'] })).toEqual([
      'info of the web',
      'warn of the web',
      'error of the web',
    ])
    expect(ledger.found({ from: ['nobody'] })).toEqual([])
  })

  it('are found by any part of them, whatever its capitals, and letter for letter', () => {
    const ledger = open()
    ledger.write(now - DAY, 'connect ECONNREFUSED ::1')
    ledger.write(now, 'file_name is 100% wrong', { from: 'web' })
    ledger.write(now, 'file name is 100 times wrong')

    expect(ledger.found({ words: 'connref' })).toEqual(['connect ECONNREFUSED ::1'])
    expect(ledger.found({ words: 'FILE_NAME' })).toEqual(['file_name is 100% wrong'])
    expect(ledger.found({ words: '100%' })).toEqual(['file_name is 100% wrong'])
    expect(ledger.found({ words: 'wrong', from: ['web'] })).toEqual(['file_name is 100% wrong'])
    expect(ledger.found({ words: '::1', since: now - 1 })).toEqual([])
  })

  it('come a page at a time, the newest page first', () => {
    const ledger = open()
    for (let nth = 1; nth <= 7; nth++) ledger.write(now - DAY * (7 - nth), `line ${nth}`)
    const page = (olderThan: number | null, words: string | null = null) =>
      ledger.logs.find({ ...everything, most: 3, olderThan, words })

    const first = page(null)
    const second = page(first.olderThan)
    const third = page(second.olderThan)

    expect(first.lines.map(({ line }) => line)).toEqual(['line 5', 'line 6', 'line 7'])
    expect(second.lines.map(({ line }) => line)).toEqual(['line 2', 'line 3', 'line 4'])
    expect(third.lines.map(({ line }) => line)).toEqual(['line 1'])
    expect(third.olderThan).toBeNull()
    expect(page(page(null, 'line').olderThan, 'line').lines).toEqual(second.lines)
    expect(ledger.logs.find({ ...everything, most: 7 }).olderThan).toBeNull()
  })

  // scope.md, "How long it keeps things"
  it('go before they are 30 days old, and leave no trace', () => {
    const sql = memory()
    const ledger = open(sql)
    const midnight = now - (now % DAY)
    ledger.write(midnight - 10 * DAY, 'a secret of ten days ago')
    ledger.write(now, 'a word of today')

    expect(ledger.sweep(now)).toBe(midnight + 20 * DAY)
    expect(ledger.sweep(midnight + 20 * DAY - 1)).toBe(midnight + 20 * DAY)
    expect(ledger.found()).toHaveLength(2)

    expect(ledger.sweep(midnight + 20 * DAY)).toBe(midnight + 30 * DAY)
    expect(ledger.found()).toEqual(['a word of today'])
    expect(ledger.found({ words: 'secret' })).toEqual([])

    expect(ledger.sweep(midnight + 30 * DAY)).toBeNull()
    expect(sql.run(`SELECT name FROM sqlite_master WHERE name GLOB '*_[0-9][0-9]*'`)).toEqual([])
  })

  it('make a message one that has to be forgotten one day, as an error does and a count does not', () => {
    const { take } = open()
    const message = { place: 'server', version: '1.0.4', by: 'person', runs: 1 }
    const logs = [{ at: now, level: 'info', from: 'api', line: 'up' }]
    const answers = [message, { ...message, logs }].map((sent) => take(JSON.stringify(sent), now))

    expect(answers).toEqual([
      { counted: true, toForget: false, toTell: false, unmapped: null, leftOut: [] },
      { counted: true, toForget: true, toTell: false, unmapped: null, leftOut: [] },
    ])
  })

  it('go with the errors that are as old, whichever is the older', () => {
    const error = { step: 'pull' }
    const about = { place: 'server', version: '1.0.4', by: 'person' }
    const vocabulary = '{"users":"visits","steps":["pull"]}'
    const nextOf = (errorAt: number, lineAt: number) => {
      const ledger = Ledger.open(memory(), { atHome: true })
      ledger.publish(vocabulary, 0)
      const logs = [{ at: lineAt, level: 'info', from: 'api', line: 'up' }]
      ledger.kept()?.take(JSON.stringify({ ...about, errors: [error] }), errorAt)
      ledger.kept()?.take(JSON.stringify({ ...about, logs }), now)
      return ledger.kept()?.sweep(now)
    }
    const midnight = now - (now % DAY)

    expect(nextOf(midnight - 3 * DAY, now)).toBe(midnight + 27 * DAY)
    expect(nextOf(now, midnight - 3 * DAY)).toBe(midnight + 27 * DAY)
  })

  // An agent asks for a rare word or a quiet source, and a day can have a million lines.
  it.each([
    ['words', { words: 'refused' }, /^SCAN w VIRTUAL TABLE INDEX \d+:M/],
    [
      'being of the least',
      { levels: ['debug'] },
      /^SEARCH l USING INDEX debug_\d+|^SCAN l USING INDEX debug_\d+/,
    ],
    ['what wrote them', { from: ['api'] }, /^SEARCH l USING INDEX sources_\d+ \(source=\?/],
    ['how grave they are', { levels: ['error'] }, /^SEARCH l USING INDEX grave_\d+/],
    ['being grave at all', { levels: ['warn', 'error'] }, /^SEARCH l USING INDEX grave_\d+/],
    [
      'a field',
      { fields: [{ name: 'ship', value: 'Ada', isLeftOut: false }] },
      /^SCAN w VIRTUAL TABLE INDEX \d+:M/,
    ],
    [
      'a short value of a field',
      { fields: [{ name: 'quay', value: '7', isLeftOut: false }] },
      /^SCAN w VIRTUAL TABLE INDEX \d+:M/,
    ],
    [
      'a part',
      { fields: [{ name: 'part', value: 'berths', isLeftOut: false }] },
      /^SCAN w VIRTUAL TABLE INDEX \d+:M/,
    ],
    ['when', { since: now - 1 }, /^SEARCH l USING INTEGER PRIMARY KEY \(rowid>\? AND rowid<\?\)/],
  ] satisfies [string, Partial<LogQuestion>, RegExp][])(
    'are found by %s without reading the whole day',
    (_, by, how) => {
      const sql = memory()
      const plans: string[] = []
      const ledger = open({
        ...sql,
        run: (statement, ...values) => {
          if (statement.startsWith('SELECT l.*')) {
            const plan = sql.run(`EXPLAIN QUERY PLAN ${statement}`, ...values)
            plans.push(...plan.map((row) => Column.text(row, 'detail')))
          }
          return sql.run(statement, ...values)
        },
      })
      ledger.write(now, 'connection refused')
      ledger.found(by)

      expect(plans[0]).toMatch(how)
      expect(plans).not.toContainEqual(expect.stringContaining('ORDER BY'))
    },
  )
})
