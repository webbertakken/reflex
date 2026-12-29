import { describe, expect, it } from 'vitest'
import { Silence } from './silence.ts'

const HOUR = 3_600_000

// docs/specs/004-interface-design/parts.md, "A thing to decide"
describe('a silence', () => {
  it.each([
    ['of a tenth of the time after 29 errors', 29, 1, true],
    ['of a tenth of the time after 28 errors', 28, 1, false],
    ['of half of the time after five errors', 5, 5, true],
    ['of half of the time after four errors', 4, 5, false],
    ['of nearly all the time after one error', 1, 9.6, true],
    ['of most of the time after one error', 1, 9.4, false],
    ['of all the time', 1, 10, true],
    ['of more than the time that is counted', 3, 12, true],
    ['of less than an hour, however many came', 100_000, 0.99, false],
    ['without an error before it', 0, 10, false],
  ])('%s', (_, errors, silentFor, isBeyond) => {
    expect(Silence.isBeyondChance({ errors, during: 10 * HOUR, silentFor: silentFor * HOUR })).toBe(
      isBeyond,
    )
  })
})
