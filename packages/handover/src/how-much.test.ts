import { describe, expect, it } from 'vitest'
import { HowMuch } from './how-much.ts'

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('how much more often something came', () => {
  it.each([
    [100, 100, 'as often as before'],
    [1001, 1000, 'as often as before'],
    [149, 100, '49 % more often'],
    [194, 100, '94 % more often'],
    [195, 100, 'twice as often'],
    [204, 100, 'twice as often'],
    [205, 100, '2.1 times as often'],
    [300, 100, '3 times as often'],
    [994, 100, '9.9 times as often'],
    [999, 100, '10 times as often'],
    [123_456, 100, '1,235 times as often'],
    [51, 100, '49 % less often'],
    [1, 5000, '99 % less often'],
    [0, 20, 'not once'],
    [20, 0, 'and not once before'],
  ])('is said as people say it: %i after %i', (now, was, says) => {
    expect(HowMuch.of(now, was)).toBe(says)
  })

  it('is not said of a few', () => {
    expect(HowMuch.of(15, 4)).toBeNull()
    expect(HowMuch.of(0, 0)).toBeNull()
  })
})
