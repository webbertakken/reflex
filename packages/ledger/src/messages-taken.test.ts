import { Day } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { onlyRow, type Row } from './sql.ts'

const now = Date.parse('2026-12-31T23:59:00Z')
const december = 2026 * 12 + 11
const vocabulary = JSON.stringify({ users: 'visits', steps: ['/start'] })
const told = { place: 'browser', version: '1.0.4', by: 'person', runs: 1 }
const visit = JSON.stringify(told)

const open = (setting: { readonly atHome?: boolean; readonly chance?: () => number } = {}) => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false, ...setting })
  ledger.publish(vocabulary, now)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  /** As if so many had come already. */
  const had = (came: number) =>
    sql.run(
      `INSERT OR REPLACE INTO messages (kind, day, came) VALUES ('with key', ?, ?)`,
      Day.firstOf(december),
      came,
    )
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
      messages: { month: december, came: 0, refused: 0, nearest: 0 },
    })
    for (let nth = 0; nth < 3; nth += 1) take(visit, now)
    take(visit, now + 60_000)

    expect(uses(now).messages).toEqual({ month: december, came: 3, refused: 0, nearest: 3 })
    expect(uses(now + 60_000)).toEqual({
      lastMessage: now + 60_000,
      messages: { month: december + 1, came: 1, refused: 0, nearest: 1 },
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
    expect(take(visit, now, 2)).toEqual({ tooMany: 'this month' })
    expect(runs()).toEqual({ n: 2 })
    expect(uses(now).messages).toEqual({ month: december, came: 2, refused: 1, nearest: 2 })
    expect(take(visit, now, 3)).toHaveProperty('counted')
  })

  it('come without a key a twentieth of the month at most in a day, and then again the next day', () => {
    const { take, uses } = open()
    const stranger = (at: number) => take(visit, at, 40, false)

    expect([stranger(now), stranger(now)]).not.toContainEqual({ tooMany: 'today' })
    expect(stranger(now)).toEqual({ tooMany: 'today' })
    expect(take(visit, now, 40)).toHaveProperty('counted')
    expect(uses(now).messages).toEqual({ month: december, came: 3, refused: 1, nearest: 2 })
    expect(stranger(now + 60_000)).toHaveProperty('counted')
  })

  it('use up nothing with a key of what may come without one, or the other way round', () => {
    const { take } = open()
    const early = Date.parse('2026-12-01T10:00:00Z')
    for (let nth = 0; nth < 20; nth += 1) take(visit, early + nth * 86_400_000, 20, false)

    expect(take(visit, now, 20, false)).toEqual({ tooMany: 'this month' })
    for (let nth = 0; nth < 20; nth += 1) expect(take(visit, now, 20)).toHaveProperty('counted')
    expect(take(visit, now, 20)).toEqual({ tooMany: 'this month' })
  })

  it('count for more than one when they tell more than ten things', () => {
    const { take, uses } = open()
    const telling = (errors: number) =>
      take(
        JSON.stringify({
          ...told,
          errors: Array.from({ length: errors }, () => ({ step: '/start' })),
        }),
        now,
      )

    telling(10)
    expect(uses(now).messages.came).toBe(1)
    telling(11)
    expect(uses(now).messages.came).toBe(3)
    telling(100)
    expect(uses(now).messages.came).toBe(13)
  })
})

/** The versions that are left of 23 with two blocks each, of which the third was handed over twice. */
const keep = (atHome: boolean, mostBlocks?: number) => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome, ...(mostBlocks !== undefined && { mostBlocks }) })
  ledger.publish(vocabulary, now)
  const kept = ledger.kept()
  const block = { line: 0, column: 0, files: ['src/board.ts'], runs: [] }
  const put = (version: string, file: string, at: number) =>
    kept?.keepMap(version, file, { digest: `${version} ${file}`, blocks: [block] }, at)
  for (let nth = 0; nth < 22; nth += 1) {
    for (const file of ['main.js', 'map.js']) put(`1.0.${nth}`, file, now + nth)
  }
  // It is handed over anew, and so it is the newest.
  put('1.0.2', 'main.js', now + 30)
  put('1.0.22', 'main.js', now + 31)
  const [left] = sql.run(`SELECT count(*) AS n FROM blocks`)
  return {
    blocks: left?.['n'],
    versions: sql.run(`SELECT version FROM maps ORDER BY put`).map((row) => row['version']),
  }
}

describe('the source maps of a project', () => {
  it('are so many blocks, and those of the versions handed over last', () => {
    const { versions, blocks } = keep(false, 44)

    expect(blocks).toBe(43)
    expect(versions).toHaveLength(22)
    expect(versions).not.toContain('1.0.0')
    expect(versions.slice(-2)).toEqual(['1.0.2', '1.0.22'])
  })

  it('stay for one version at least', () => {
    expect(keep(false, 0).versions).toEqual(['1.0.22'])
  })

  it('all stay at home', () => {
    expect(keep(true).versions).toHaveLength(23)
  })

  it('count as a message when a version names them, and are refused after the last', () => {
    const { announceMaps, uses } = open()

    expect(announceMaps('1.0.0', { 'main.js': 'a' }, now, 1)).toEqual({ wanted: ['main.js'] })
    expect(announceMaps('1.0.1', {}, now, 1)).toEqual({ tooMany: 'this month' })
    expect(uses(now).messages.came).toBe(0)
  })
})
