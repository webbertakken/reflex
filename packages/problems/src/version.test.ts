import { describe, expect, it } from 'vitest'
import { Version } from './version.ts'

/** Whether a version that came out on one day holds a repair of version 1.0.4, from day 10. */
const holds = (name: string, day: number, repair = '1.0.4') =>
  Version.holds({ name, cameOut: day }, { name: repair, cameOut: 10 })

describe('Version.isCommit', () => {
  it('tells what nobody knows by heart from a number', () => {
    expect(['7c5882a', '1.0.4', '2026.12.26', 'v2'].map(Version.isCommit)).toEqual([
      true,
      false,
      false,
      false,
    ])
  })
})

describe('Version.last', () => {
  it('is the one that came out last, unless its number is lower', () => {
    const [old, next, commit] = [
      { name: '1.0.4', cameOut: 10 },
      { name: '1.0.5', cameOut: 20 },
      { name: '7c5882a', cameOut: 40 },
    ]
    expect(Version.last([old, next])).toBe(next)
    expect(Version.last([old, next, { name: '0.9.1', cameOut: 30 }])).toBe(next)
    expect(Version.last([old, next, commit])).toBe(commit)
  })
})

describe('Version.isName', () => {
  it.each([
    '1.0.4',
    'v2.1.0-rc.1',
    '1.0.4-0',
    '2026.12.26',
    '1234',
    '7c5882a',
    '7c5882a3c3'.repeat(4),
    '7c5882a3'.repeat(8),
  ])('takes a number, or a commit: %s', (name) => {
    expect(Version.isName(name)).toBe(true)
  })

  // problems.md, "What an error tells": anybody can send one, so no word of theirs may be in it.
  it.each([
    '',
    '1.0.4 run-this',
    '1.0.4-run-this',
    'run 1.0.4',
    'latest',
    'facade',
    '1.0.4\n',
    '1..4',
    '1.0.4-',
    '1.'.repeat(32) + '1',
    'a'.repeat(65),
  ])('refuses anything else: %j', (name) => {
    expect(Version.isName(name)).toBe(false)
  })
})

const may = (name: string, repair: string) =>
  Version.mayHold({ name, cameOut: 9 }, { name: repair, cameOut: 10 })

// docs/specs/008-tasks/tasks.md, "How a task ends"
describe('Version.mayHold', () => {
  it('is said of a commit, and of any number that is not lower', () => {
    expect(may('9045f60', 'c7a8f08')).toBe(true)
    expect(may('1.0.5', '1.0.4')).toBe(true)
    expect(may('1.0.3', '1.0.4')).toBe(false)
  })
})

describe('Version.holds', () => {
  it('finds a repair in its own version, and in a later one', () => {
    expect(holds('1.0.4', 10)).toBe(true)
    expect(holds('1.0.5', 12)).toBe(true)
    expect(holds('2.0.0', 12)).toBe(true)
  })

  it('finds it in its own version also when that was heard of before', () => {
    expect(holds('1.0.4', 9)).toBe(true)
  })

  it('goes by the number when two came out at the same moment', () => {
    expect(holds('1.0.5', 10)).toBe(true)
    expect(holds('1.0.3', 10)).toBe(false)
  })

  it('does not find it in an earlier one', () => {
    expect(holds('1.0.3', 9)).toBe(false)
  })

  // problems.md, "Solved in a version"
  it('does not find it in an old number that somebody runs for the first time', () => {
    expect(holds('0.9.1', 12)).toBe(false)
    expect(holds('v1.0.3', 12, 'v1.0.4')).toBe(false)
  })

  it('does not find it in a higher number that was out before the repair', () => {
    expect(holds('2.0.0', 9)).toBe(false)
  })

  it('reads numbers, not digits', () => {
    expect(holds('10.0.0', 12, '9.0.0')).toBe(true)
    expect(holds('1.0.10', 12, '1.0.9')).toBe(true)
    expect(holds('1.0.9', 12, '1.0.10')).toBe(false)
  })

  it('finds what a candidate held in the version that came of it', () => {
    expect(holds('1.0.4', 12, '1.0.4-rc.1')).toBe(true)
  })

  it('goes by time alone where a version has no number', () => {
    expect(holds('3fdde6b', 12, '7c5882a')).toBe(true)
    expect(holds('3fdde6b', 9, '7c5882a')).toBe(false)
    expect(holds('0.9.1', 12, '7c5882a')).toBe(true)
  })
})

const at = (moment: string) => Date.parse(`${moment}Z`)

// docs/specs/006-counting/changes.md, "When it began"
describe('what came out when something began', () => {
  it('did so on that day, or from noon of the day before', () => {
    const [early, noon, day, night, after] = [
      { name: '1.0.0', cameOut: at('2026-12-27T11:59') },
      { name: '1.0.1', cameOut: at('2026-12-27T12:00') },
      { name: '1.0.2', cameOut: at('2026-12-28T00:00') },
      { name: '1.0.3', cameOut: at('2026-12-28T23:59') },
      { name: '1.0.4', cameOut: at('2026-12-29T00:00') },
    ] as const

    const all = [early, noon, day, night, after]
    expect(Version.outBy(at('2026-12-28T00:00'), all)).toEqual([noon, day, night])
  })
})
