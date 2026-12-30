import { describe, expect, it } from 'vitest'
import { Due } from './due.ts'
import { now } from './night.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const last = now - 20 * HOUR

// docs/specs/006-counting/pulse.md, "When it is due"
describe('when something is to come again', () => {
  it.each([
    ['a day later where it came every day', [1, 1, 1, 0], 1],
    ['a day later where only one day is known', [1], 1],
    ['a day later where nothing is known', [], 1],
    ['as many days later as it once stayed away', [1, 0, 1, 1, 0, 0, 1], 3],
    ['a week later where it comes once a week', [0, 1, 0, 0, 0, 0, 0, 0, 1, 0], 7],
    ['by the days that had too many to tell as well', [1, null, 1], 1],
  ])('is %s', (_, each, days) => {
    expect(Due.at({ each }, last)).toBe(last + days * DAY)
  })

  it('is known once it came at about the same time on three days, and never from one', () => {
    expect([{}, { onTime: 1 }, { onTime: 2 }, { onTime: 3 }].map(Due.isKnown)).toEqual([
      false,
      false,
      false,
      true,
    ])
  })

  it('is missed once it is later than a tenth of the time between two', () => {
    expect(Due.isMissed({ each: [1, 1] }, now - 26 * HOUR, now)).toBe(false)
    expect(Due.isMissed({ each: [1, 1] }, now - 26.5 * HOUR, now)).toBe(true)
    expect(Due.isMissed({ each: [1, 0, 1] }, now - 52 * HOUR, now)).toBe(false)
    expect(Due.isMissed({ each: [1, 0, 1] }, now - 53 * HOUR, now)).toBe(true)
  })
})
