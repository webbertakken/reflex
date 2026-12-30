import { describe, expect, it } from 'vitest'
import { GoingOn } from './going-on.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

// docs/specs/007-problems/problems.md, "What goes on"
describe('an error', () => {
  it.each([
    ['goes on when the next one is due within six hours', 4, 4, DAY, 0, true],
    ['only happens when the next one takes longer', 3, 3, DAY, 0, false],
    ['is a slip when it came twice, however shortly after each other', 2, 1, HOUR, 0, false],
    ['goes on from the third one on', 3, 2, HOUR, 0, true],
    ['stopped by itself when chance does not explain the silence', 40, 40, DAY, 3 * HOUR, false],
  ])('%s', (_, inADay, errors, during, silentFor, goesOn) => {
    expect(GoingOn.is(inADay, { errors, during, silentFor })).toBe(goesOn)
  })
})
