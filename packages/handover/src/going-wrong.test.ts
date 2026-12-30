import type { FaultShown } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { GoingWrong } from './going-wrong.ts'
import { problem } from './night.ts'
import { Wording } from './wording.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const MINUTE = 60_000
const clock = Clock.at(now, 'UTC')

const faultOf = (more: Partial<FaultShown> = {}) => ({
  project: 'harbour',
  number: 7,
  problem: null,
  words: 'no room for <num>',
  row: 'no room for 3',
  arose: 'berths.ts:4 in moor',
  level: 'error' as const,
  state: 'ongoing' as const,
  first: now - 300 * MINUTE,
  last: now - 3 * MINUTE,
  all: 9,
  times: 3,
  course: [3],
  sources: [{ name: 'harbour-api', came: 3 }],
  levels: { debug: 0, info: 0, warn: 0, error: 3 },
  ...more,
})

const saysOf = (faults: readonly ReturnType<typeof faultOf>[], isNarrowed = false) => {
  const { says, below } = GoingWrong.of(
    { faults, whose: 'harbour', time: 'the last 24 hours', isNarrowed },
    clock,
  )
  return `${Wording.text(says)} ${below}`
}

const late = { last: now - 70 * MINUTE }
const warning = faultOf({ level: 'warn' })

// docs/specs/004-interface-design/pages.md, "The page of errors"
describe('whether anything goes wrong now', () => {
  it.each([
    [
      'Something goes wrong now. "no room for <num>" came 3 times, the last time 3 minutes ago.',
      [faultOf()],
    ],
    [
      'Nothing goes wrong now. "no room for <num>" came 3 times, the last time 1 hour ago. It is new. One warning came besides.',
      [faultOf({ ...late, state: 'new' }), warning],
    ],
    [
      'Something goes wrong now. "no berth" came once, 3 minutes ago. Three errors that differ came in the last 24 hours. One of them is new. Two warnings came besides.',
      [
        faultOf({ ...late, state: 'new' }),
        faultOf({ words: 'no berth', times: 1 }),
        faultOf(late),
        warning,
        warning,
      ],
    ],
  ])('says: %s', (says, faults) => {
    expect(saysOf(faults)).toBe(says)
  })

  it('counts how many are new', () => {
    const fresh = faultOf({ state: 'new' })
    expect(saysOf([fresh, fresh])).toContain('All of them are new.')
    expect(saysOf([fresh, fresh, faultOf()])).toContain('Two of them are new.')
  })

  it('names a problem as everything else does', () => {
    expect(saysOf([faultOf({ problem: problem(51) })])).toMatch(/now\. "[^".]+" came 3 times/)
  })

  it('is well where no error came, and says of warnings that they are none', () => {
    expect(saysOf([])).toBe(
      'Nothing went wrong in the last 24 hours. No error and no warning came in harbour.',
    )
    expect(saysOf([warning])).toBe(
      'Nothing went wrong in the last 24 hours. No error came in harbour. One warning came besides.',
    )
  })

  it('leaves out what somebody resolved or ignores', () => {
    expect(saysOf([faultOf({ state: 'ignored' }), faultOf({ state: 'resolved' })])).toContain(
      'Nothing went wrong',
    )
  })

  it('says how many there are where somebody looks for some of them', () => {
    expect(saysOf([faultOf()], true)).toBe(
      'One fault is like that. In harbour, in the last 24 hours.',
    )
    expect(saysOf([faultOf(), warning], true)).toMatch(/^Two faults are like that\./)
  })
})
