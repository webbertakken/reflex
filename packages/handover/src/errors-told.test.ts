import { describe, expect, it } from 'vitest'
import { ErrorsTold } from './errors-told.ts'
import { Wording } from './wording.ts'

const told = (open: number, mended: number) =>
  Wording.text(ErrorsTold.of({ open, mended, last: '2 hours ago' }))

// docs/specs/004-interface-design/parts.md, "How many errors"
describe('how many errors came', () => {
  it('is said with when the last open one came, where nothing beside it says so', () => {
    expect(told(17, 0)).toBe('17 errors, the last one 2 hours ago')
    expect(told(12, 466)).toBe(
      '12 errors, the last one 2 hours ago, and 466 of what is repaired by now',
    )
    expect(told(0, 5)).toBe('5 errors of what is repaired by now')
    expect(Wording.text(ErrorsTold.of({ open: 49, mended: 3, problems: 9 }))).toBe(
      '49 errors of 9 problems, and 3 of what is repaired by now',
    )
  })

  it.each([
    [0, 0, 'No error'],
    [1, 0, '1 error'],
    [1200, 0, '1,200 errors'],
    [2, 588, '2 errors, and 588 of what is repaired by now'],
    [0, 588, '588 errors of what is repaired by now'],
    [0, 1, '1 error of what is repaired by now'],
  ])('is said of %i open and %i mended as %j', (open, mended, says) => {
    expect(Wording.text(ErrorsTold.of({ open, mended }))).toBe(says)
  })
})
