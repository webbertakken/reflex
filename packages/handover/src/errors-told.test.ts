import { describe, expect, it } from 'vitest'
import { ErrorsTold } from './errors-told.ts'
import { Wording } from './wording.ts'

// docs/specs/004-interface-design/parts.md, "How many errors"
describe('how many errors came', () => {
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
