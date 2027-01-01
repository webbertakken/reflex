import { describe, expect, it } from 'vitest'
import { HeldAgainst } from './held-against.ts'

const since = 'since 9:00'

// docs/specs/006-counting/changes.md, "What is compared"
describe('a count of 24 hours of which the day before knows a part', () => {
  it('says how often it came in those hours, beside the same ones of the day before', () => {
    expect(HeldAgainst.inPart(70, { now: 40, was: 10 }, since)).toMatchObject({
      now: 70,
      was: null,
      partly: 'Since 9:00 it is 40, 4 times as many as in the same hours of the day before.',
    })
  })

  it('says that not one came in them, or nothing where none came on either day', () => {
    expect(HeldAgainst.inPart(3, { now: 0, was: 20 }, since).partly).toMatch(
      /^Since 9:00 not one came/,
    )
    expect(HeldAgainst.inPart(3, { now: 0, was: 0 }, since).partly).toBeNull()
  })
})
