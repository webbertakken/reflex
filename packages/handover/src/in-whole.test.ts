import { describe, expect, it } from 'vitest'
import { inWhole } from './in-whole.ts'

describe('whole things of what is worked out', () => {
  it('add up to the whole of all, for a part is carried over to the next', () => {
    expect(inWhole([0, 0.7, 0.7, 0.7, 0.7, 0.7])).toEqual([0, 1, 0, 1, 1, 0])
    expect(inWhole([0.4, 0.4, 0.4, 0])).toEqual([0, 1, 0, 0])
  })

  it('can each stand for more than one', () => {
    expect(inWhole([10, 5, 5], 10)).toEqual([1, 1, 0])
  })
})
