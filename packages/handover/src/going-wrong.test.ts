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
  looked: null,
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

const saysOf = (
  faults: readonly ReturnType<typeof faultOf>[],
  isNarrowed = false,
  besides = { errors: 0, warnings: 0 },
) => {
  const { says, below } = GoingWrong.of(
    { faults, besides, whose: 'harbour', time: 'the last 24 hours', isNarrowed },
    clock,
  )
  return `${Wording.text(says)} ${below}`
}

const refused = (words: string, more: Partial<FaultShown> = {}) =>
  faultOf({ level: 'warn', words, ...more })

const late = { last: now - 70 * MINUTE }
const warning = faultOf({ level: 'warn' })

// docs/specs/004-interface-design/pages.md, "The page of errors"
describe('whether anything fails now', () => {
  it.each([
    [
      'Something fails now. "no room for 3" came 3 times, the last time 3 minutes ago.',
      [faultOf()],
    ],
    [
      'Nothing fails now. 3 warnings came, the last one 3 minutes ago. "no room for 3" came 3 times, the last time 1 hour ago. That error is new.',
      [faultOf({ ...late, state: 'new' }), warning],
    ],
    [
      'Something fails now. "no berth" came once, 3 minutes ago. Three different errors came in the last 24 hours. One of the errors is new. 6 warnings came, the last one 3 minutes ago.',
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
    expect(saysOf([fresh, fresh, faultOf()])).toContain('Two of the errors are new.')
    expect(saysOf([fresh, fresh], true)).toMatch(
      /In harbour, in the last 24 hours\. All of them are new\.$/,
    )
  })

  it('quotes the last error while something fails, and says when it came once that is over', () => {
    const [often, lately] = [
      faultOf({ ...late, words: 'often', times: 40 }),
      faultOf({ words: 'lately', times: 2 }),
    ]
    expect(saysOf([often, lately])).toContain('"lately" came twice, the last time 3 minutes ago.')
    const over = { ...lately, last: now - 38 * MINUTE }
    expect(saysOf([over, often])).toBe(
      'Nothing fails now. The last error came 38 minutes ago, one of two different ones in the last 24 hours.',
    )
  })

  it('says what was refused apart from the other warnings, for that is no fault', () => {
    const [often, once] = [
      refused('[prompt] refused <num> full', { times: 1801, last: now - 17_000 }),
      refused('refused: a name is required', { times: 1 }),
    ]
    expect(saysOf([often, once])).toBe(
      'Nothing failed in the last 24 hours. 1,802 requests were refused, the last one 17 seconds ago.',
    )
    expect(saysOf([once, warning])).toMatch(
      / 1 request was refused, 3 minutes ago\. 3 other warnings came, the last one 3 minutes ago\.$/,
    )
    expect(saysOf([refused('connection refused')])).toContain(' 3 warnings came')
  })

  it('counts those that are not shown as well', () => {
    const more = { errors: 7, warnings: 2 }
    expect(saysOf([faultOf()], false, more)).toContain(
      'Eight different errors came in the last 24 hours.',
    )
    expect(saysOf([warning], false, more)).toContain(' At least 3 warnings came, ')
    expect(saysOf([faultOf()], true, more)).toMatch(/^Ten faults are like that\./)
  })

  it('names a problem as everything else does', () => {
    expect(saysOf([faultOf({ problem: problem(51) })])).toMatch(/now\. "[^".]+" came 3 times/)
  })

  it('is well where no error came, whatever was warned of', () => {
    expect(saysOf([])).toBe(
      'Nothing failed in the last 24 hours. No error and no warning came in harbour.',
    )
    expect(saysOf([warning])).toBe(
      'Nothing failed in the last 24 hours. 3 warnings came, the last one 3 minutes ago.',
    )
  })

  it('leaves out what somebody resolved or ignores', () => {
    expect(saysOf([faultOf({ state: 'ignored' }), faultOf({ state: 'resolved' })])).toContain(
      'Nothing failed',
    )
  })

  it('says how many there are where somebody looks for some of them', () => {
    expect(saysOf([faultOf()], true)).toBe(
      'One fault is like that. In harbour, in the last 24 hours.',
    )
    expect(saysOf([faultOf(), warning], true)).toMatch(/^Two faults are like that\./)
  })
})
