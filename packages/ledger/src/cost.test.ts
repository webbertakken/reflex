import { Day } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Column } from './sql.ts'

const TEN = Date.parse('2026-12-26T10:00:00Z')
const MINUTE = 60_000

const vocabulary = {
  users: 'repositories',
  events: { build: { start: [], end: ['well', 'badly'] } },
  ways: { action: 1000 },
  steps: ['pull'],
  platforms: ['ubuntu', 'macos', 'windows'],
}

/** A project that had so many messages this month, of which chance does not pick the next ones to be counted. */
const open = (had = 1000) => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false, chance: () => 0.5 })
  ledger.publish(JSON.stringify(vocabulary), 0)
  sql.run(
    `INSERT INTO messages (kind, day, came) VALUES ('with key', ?, ?)`,
    Day.of(new Date(TEN)),
    had,
  )
  const changed = (): number =>
    sql.run('SELECT total_changes() AS rows').reduce((_, row) => Column.number(row, 'rows'), 0)

  /** How many rows a message changes, for each of which a hosted Reflex pays. */
  return (message: object, now: number): number => {
    const before = changed()
    const run = { place: 'machine', version: '1.0.4', by: 'pipeline', runs: 1 }
    expect(ledger.kept()?.take(JSON.stringify({ ...run, ...message }), now)).toMatchObject({
      counted: true,
    })
    return changed() - before
  }
}

// scope.md, "It stays cheap as it grows"
describe('what a message costs', () => {
  it('is one row for a run, and one more for the first of its version in an hour', () => {
    const costOf = open()

    expect(costOf({}, TEN)).toBe(2)
    expect(costOf({}, TEN + MINUTE)).toBe(1)
    expect(costOf({}, TEN + 60 * MINUTE)).toBe(2)
  })

  it('is one row more for the first thousand of a month, for those are counted one by one', () => {
    const costOf = open(998)
    costOf({}, TEN)

    expect(costOf({}, TEN)).toBe(2)
    expect(costOf({}, TEN)).toBe(1)
  })

  it('is one row more for each event that differs, and another one the first time in an hour', () => {
    const costOf = open()
    costOf({}, TEN)
    const events = [
      ['build', 'start'],
      ['build', 'end', 'well'],
      ['build', 'start'],
    ]

    expect(costOf({ events }, TEN)).toBe(5)
    expect(costOf({ events }, TEN)).toBe(3)
  })

  it('is nothing for a repository that was seen this month', () => {
    const costOf = open()
    costOf({}, TEN)
    const repository = { number: 7, way: 'action' }

    expect(costOf({ repository }, TEN)).toBe(3)
    expect(costOf({ repository }, TEN)).toBe(1)
    expect(costOf({ repository: { ...repository, folders: [8, 9] } }, TEN)).toBe(3)
  })

  it('is two rows at most for each of ten things, of which it counts as one message', () => {
    const costOf = open(100_000)
    const on = { ubuntu: null, macos: null, windows: null }
    const errors = Array.from({ length: 100 }, () => ({ step: 'pull', on }))

    // 400 things, so it counts as 40.
    expect(costOf({ errors }, TEN)).toBeLessThanOrEqual(2 * 400 + 5)
  })
})
