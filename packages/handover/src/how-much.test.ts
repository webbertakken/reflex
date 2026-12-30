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

  it.each([
    [100, 100, ', as many as the day before'],
    [1001, 1000, ', as many as the day before'],
    [104, 100, ', as many as the day before'],
    [95, 100, ', 5 % fewer than the day before'],
    [112, 100, ', 12 % more than the day before'],
    [88, 100, ', 12 % fewer than the day before'],
    [200, 100, ', twice as many as the day before'],
    [450, 100, ', 4.5 times as many as the day before'],
    [0, 100, ', and 100 the day before'],
    [40, 0, ', and none the day before'],
    [5, 0, ', and none the day before'],
    [5, 9, ', and 9 the day before'],
  ])('stands behind a number of which there were so many: %i after %i', (now, was, says) => {
    expect(HowMuch.beside(now, was, 'the day before')).toBe(says)
  })

  it.each([
    [100, 100, null, 'the same'],
    [0, 0, null, 'the same'],
    [1001, 1000, null, 'the same'],
    [149, 100, 'up', '49 %'],
    [204, 100, 'up', '2 times'],
    [450, 100, 'up', '4.5 times'],
    [51, 100, 'down', '49 %'],
    [20, 0, 'up', 'from none'],
    [0, 20, 'down', 'to none'],
    [4, 10, null, 'was 10'],
  ])('has a word or two for it in short: %i after %i', (now, was, to, says) => {
    expect(HowMuch.turn(now, was)).toEqual({ to, says })
  })

  it.each([
    ['up', 'good', 'better'],
    ['down', 'good', 'worse'],
    ['up', 'bad', 'worse'],
    ['down', 'bad', 'better'],
    ['up', null, null],
    [null, 'good', null],
  ] as const)('turned %s of what is %s, and so is %s', (to, more, judged) => {
    expect(HowMuch.judged(to, more)).toBe(judged)
  })

  it('is not said of a few', () => {
    expect(HowMuch.of(15, 4)).toBeNull()
    expect(HowMuch.of(0, 0)).toBeNull()
  })
})
