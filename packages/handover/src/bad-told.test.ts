import { Day } from '@reflex/counting'
import { HowBad } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { BadTold } from './bad-told.ts'

const says = 'went on by themselves'

// docs/specs/004-interface-design/parts.md, "What went wrong"
describe('what became of what went wrong', () => {
  it.each([
    [189, 189, 'All of them went on by themselves.'],
    // Some of them were of the day before.
    [189, 191, 'All of them went on by themselves.'],
    [189, 187, 'All but 2 of them went on by themselves.'],
    [189, 57, '57 of them went on by themselves, and 132 did not.'],
    [2, 1, '1 of them went on by themselves, and 1 did not.'],
    [189, 0, 'None of them went on by themselves.'],
  ])('of %i is said by the %i that ended well', (count, after, words) => {
    expect(BadTold.became(count, { count: after, says, others: null })).toBe(words)
  })

  it.each([
    [189, 189, 'All of them went on by themselves.'],
    [189, 186, 'All but 3 of them went on by themselves. The other 3 stood still.'],
    [189, 188, 'All but 1 of them went on by themselves. The other one stood still.'],
    [189, 57, '57 of them went on by themselves. The other 132 stood still.'],
    [189, 0, 'None of them went on by themselves. They stood still.'],
  ])('of %i, of which %i ended well, says what the others did', (count, after, words) => {
    expect(BadTold.became(count, { count: after, says, others: 'stood still' })).toBe(words)
  })

  it('is not said where nobody tells, nor of a single one', () => {
    expect(BadTold.became(189, null)).toBeNull()
    expect(BadTold.became(1, { count: 1, says, others: null })).toBeNull()
  })
})

describe('how often it went wrong', () => {
  it.each([
    [12.3, true, '225 times in 24 hours, about one to every 12 turns'],
    [0.9, true, '225 times in 24 hours'],
    [12.3, false, '225 times in 24 hours'],
    // It got done after all, so it is no share of what never did.
    [HowBad.LATE, true, '225 times in 24 hours'],
  ])(
    'is one in %d of what the project is there for, where that is known',
    (among, isOfVital, words) => {
      const counts = { group: 'Turns', called: ['turn', 'turns'] as const }

      expect(BadTold.often({ count: 225, among, isOfVital }, counts)).toBe(words)
    },
  )
})

describe('asking why it happened', () => {
  const from = Date.parse('2026-12-29T22:00Z')
  const [monday, tuesday] = [Day.of(new Date(from)), Day.of(new Date(from)) + 1]

  it('is of the day of which most of its hours are, the last where they are as many', () => {
    expect(BadTold.dayOf([5, 5, 2, 7, 0], from)).toBe(monday)
    expect(BadTold.dayOf([5, 5, 3, 7, 0], from)).toBe(tuesday)
    expect(BadTold.dayOf([5, 5, 3, 8, 0], from)).toBe(tuesday)
  })

  it('has the address of that fact', () => {
    expect(BadTold.askAt(['turn', 'failed', 'cut off'], tuesday)).toBe(
      '2026-12-30/happened/turn/failed/cut%20off',
    )
  })
})
