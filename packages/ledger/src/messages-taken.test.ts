import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { onlyRow, type Row } from './sql.ts'

const now = Date.parse('2026-12-31T23:59:00Z')
const december = 2026 * 12 + 11
const vocabulary = JSON.stringify({ users: 'visits', steps: ['/start'] })
const visit = JSON.stringify({ place: 'browser', version: '1.0.4', by: 'person', runs: 1 })

const open = (setting: { readonly atHome?: boolean; readonly chance?: () => number } = {}) => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false, ...setting })
  ledger.publish(vocabulary, now)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  /** As if so many had come already. */
  const had = (came: number) =>
    sql.run(`INSERT OR REPLACE INTO messages (month, came) VALUES (?, ?)`, december, came)
  const runs = (): Row => onlyRow(sql.run(`SELECT sum(person) AS n FROM runs`))
  return { ...kept, had, runs }
}

/** Numbers that go through all of 0 to 1, one after the other. */
const evenly = (steps: number) => {
  let nth = 0
  return () => {
    nth += 1
    return (nth % steps) / steps
  }
}

// docs/specs/014-accounts/accounts.md, "What it may cost"
describe('the messages of a month', () => {
  it('are counted one by one, each month by itself', () => {
    const { take, uses } = open()
    expect(uses(now)).toEqual({
      lastMessage: null,
      messages: { month: december, came: 0, refused: 0 },
    })
    for (let nth = 0; nth < 3; nth += 1) take(visit, now)
    take(visit, now + 60_000)

    expect(uses(now).messages).toEqual({ month: december, came: 3, refused: 0 })
    expect(uses(now + 60_000)).toEqual({
      lastMessage: now + 60_000,
      messages: { month: december + 1, came: 1, refused: 0 },
    })
  })

  it('do not hold those that cannot be read', () => {
    const { take, uses } = open()

    expect(take('{}', now)).toHaveProperty('refused')
    expect(uses(now).messages.came).toBe(0)
  })

  it.each([
    [1000, 1000, 2000],
    [100_000, 2000, 102_000],
  ])('are added to %i by chance, %i more, which comes to %i', (had, more, sum) => {
    const { take, uses, ...ledger } = open({ chance: evenly(1000) })
    ledger.had(had)
    for (let nth = 0; nth < more; nth += 1) take(visit, now)

    expect(uses(now).messages.came).toBeCloseTo(sum, -1)
  })

  it('are refused once there were as many as it may, and nothing of those is kept', () => {
    const { take, uses, runs } = open()

    expect(take(visit, now, 2)).toHaveProperty('counted')
    expect(take(visit, now, 2)).toHaveProperty('counted')
    expect(take(visit, now, 2)).toEqual({ tooMany: true })
    expect(runs()).toEqual({ n: 2 })
    expect(uses(now).messages).toEqual({ month: december, came: 2, refused: 1 })
    expect(take(visit, now, 3)).toHaveProperty('counted')
  })
})

/** The versions that are left of 23, of which the third was handed over twice. */
const keep = (atHome: boolean) => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome })
  ledger.publish(vocabulary, now)
  const kept = ledger.kept()
  const block = { line: 0, column: 0, files: ['src/board.ts'], runs: [] }
  for (let nth = 0; nth < 22; nth += 1) {
    for (const file of ['main.js', 'map.js']) kept?.keepMap(`1.0.${nth}`, file, [block], now + nth)
  }
  // The first one that is still there is handed over anew, and so it is the newest.
  kept?.keepMap('1.0.2', 'main.js', [block], now + 30)
  kept?.keepMap('1.0.22', 'main.js', [block], now + 31)
  return sql.run(`SELECT DISTINCT version FROM maps ORDER BY put`).map((row) => row['version'])
}

describe('the source maps of a project', () => {
  it('are those of the last 20 versions that were handed over', () => {
    const versions = keep(false)

    expect(versions).toHaveLength(20)
    expect(versions).toContain('1.0.2')
    expect(versions).toContain('1.0.22')
    expect(versions).not.toContain('1.0.3')
  })

  it('all stay at home', () => {
    expect(keep(true)).toHaveLength(23)
  })
})
