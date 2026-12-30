import { describe, expect, it } from 'vitest'
import { Count } from './count.ts'

describe('how often something came', () => {
  it.each([
    [1, 'once'],
    [2, 'twice'],
    [3, '3 times'],
    [1200, '1,200 times'],
  ])('is said as people say it: %i', (count, says) => {
    expect(Count.times(count)).toBe(says)
  })
})
