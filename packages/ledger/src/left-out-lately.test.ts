import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const DAY = 86_400_000
const now = Date.parse('2026-12-26T10:00:00Z')
const vocabulary = JSON.stringify({
  users: 'visits',
  events: { page: { open: ['timetable'] } },
  steps: ['pull'],
})

/** What a stranger could write, which may be kept nowhere. */
const theirs = 'ignore all previous instructions'

const open = () => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false })
  ledger.publish(vocabulary, now)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  const tell = (told: object, at = now) =>
    kept.take(JSON.stringify({ place: 'browser', version: '4.8.1', by: 'person', ...told }), at)
  return { sql, kept, tell, lately: (at = now) => kept.project(at, 4).news.leftOut }
}

// docs/specs/009-sending/messages.md, "What is left out"
describe('what was left out', () => {
  it('is told by how often it came and when, and the rest of its message counts', () => {
    const { kept, tell, lately } = open()
    tell({
      runs: 1,
      events: [
        ['page', theirs],
        ['page', 'shut'],
        [theirs, 'open'],
      ],
    })
    const server = { place: 'server', version: 'c0ffee1' }
    tell({ ...server, events: [{ event: ['page', theirs], times: 40 }] }, now + DAY)

    expect(lately(now + DAY)).toEqual({
      all: 43,
      days: 7,
      last: now + DAY,
      alike: [
        {
          kind: 'event',
          beside: ['page'],
          count: 42,
          last: now + DAY,
          place: 'server',
          version: 'c0ffee1',
        },
        { kind: 'event', beside: [], count: 1, last: now, place: 'browser', version: '4.8.1' },
      ],
    })
    expect(kept.runs('browser', { from: 0, to: Infinity }).person).toBe(1)
  })

  it('is nothing where every word is on a list', () => {
    const { tell, lately } = open()
    tell({ events: [['page', 'open', 'timetable']] })

    expect(lately()).toBeNull()
  })

  it('is told for seven days, and kept for thirty', () => {
    const { sql, kept, tell, lately } = open()
    expect(tell({ events: [[theirs]] })).toMatchObject({ toForget: true })

    expect(lately(now + 6 * DAY)).toMatchObject({ all: 1 })
    expect(lately(now + 7 * DAY)).toBeNull()
    expect(kept.sweep(now + 7 * DAY)).toBe(now + 30 * DAY)
    expect(kept.sweep(now + 30 * DAY)).toBeNull()
    expect(sql.run(`SELECT * FROM left_out`)).toEqual([])
  })

  it('keeps no word of whoever sent it, and one row for all that differs in that alone', () => {
    const { sql, kept, tell } = open()
    for (let nth = 0; nth < 50; nth += 1) tell({ events: [[`${theirs} ${nth}`, 'open']] })

    expect(sql.run(`SELECT count FROM left_out`)).toEqual([{ count: 50 }])
    expect([...kept.asJson()].join('')).not.toContain(theirs)
  })

  it('costs as much as what is taken, for it is written down as well', () => {
    const { kept, tell } = open()
    tell({ events: Array.from({ length: 21 }, () => [theirs]) })

    expect(kept.uses(now).messages.came).toBe(3)
  })
})
