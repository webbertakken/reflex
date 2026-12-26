import { describe, expect, it } from 'vitest'
import { PerMinute } from './per-minute.ts'

describe('what is counted per minute', () => {
  it('is counted apart for each thing, and anew in the next minute', () => {
    const clock = { now: 60_000 * 5 }
    const { timesOf } = PerMinute.count(() => clock.now)

    expect([timesOf('one'), timesOf('one'), timesOf('other')]).toEqual([1, 2, 1])
    clock.now += 59_999
    expect(timesOf('one')).toBe(3)
    clock.now += 1
    expect([timesOf('one'), timesOf('other')]).toEqual([1, 1])
  })

  it.each([
    [0, 60],
    [1, 60],
    [1000, 59],
    [59_999, 1],
  ])('says after %i ms that %i seconds are left', (past, left) => {
    expect(PerMinute.count(() => 60_000 * 5 + past).secondsLeft()).toBe(left)
  })
})
