import { describe, expect, it } from 'vitest'
import type { Budget } from './measured.ts'
import { OverBudget, type Judged } from './over-budget.ts'

const OF_50: Budget = { atMost: 50 }

/** Rounds in a row: x was over the budget, and a dot was within it. */
const rounds = (drawn: string, budget: Budget = OF_50): readonly Judged[] =>
  drawn.split('').map((one) => ({ isOver: one === 'x', budget }))

const told = (drawn: string): readonly (readonly [number, number, number | null])[] =>
  OverBudget.spells(rounds(drawn)).map(({ from, told: at, mended }) => [from, at, mended])

// docs/specs/015-measurements/measurements.md, "When it is over its budget"
describe('a measurement that is over its budget', () => {
  it('is no problem after one round', () => {
    expect(told('..........x')).toEqual([])
    expect(told('..........x....x')).toEqual([])
    expect(told('x')).toEqual([])
    expect(told('')).toEqual([])
  })

  it('is one after two in a row, and began with the first of them', () => {
    expect(told('..........xx')).toEqual([[10, 11, null]])
    expect(told('xx')).toEqual([[0, 1, null]])
  })

  it('takes a longer row where chance had it over before', () => {
    expect(told('...x....x..x....x...x..xx')).toEqual([])
    expect(told('...x....x..x....x...x..xxx')).toEqual([[23, 25, null]])
  })

  it('looks at no more than the 20 rounds before', () => {
    expect(told('x.x.x.x.x.x....................xx')).toEqual([[31, 32, null]])
  })

  it('has its row counted anew under another budget', () => {
    const spells = OverBudget.spells([
      ...rounds('...x..x..x'),
      ...rounds('xx', { atMost: 40 }),
      ...rounds('....x', { atMost: 60 }),
    ])

    expect(spells).toEqual([
      { from: 10, told: 11, mended: null, again: null, over: 3, of: 7, within: 0 },
    ])
  })
})

const needed = (over: number, of: number): number | null => OverBudget.needed({ over, of })

// docs/specs/015-measurements/measurements.md, "When it is mended"
describe('a measurement that was over its budget', () => {
  it('is mended once chance explains the rounds within at most once in twenty times', () => {
    expect(told('...xxx....')).toEqual([[3, 4, null]])
    expect(told('...xxx.....')).toEqual([[3, 4, 10]])
    expect(OverBudget.spells(rounds('...xxx.....'))).toEqual([
      { from: 3, told: 4, mended: 10, again: null, over: 3, of: 8, within: 5 },
    ])
  })

  it('needs so many rounds for that', () => {
    expect([needed(2, 2), needed(3, 3), needed(4, 4), needed(6, 6)]).toEqual([19, 5, 3, 2])
    expect([needed(6, 11), needed(11, 21), needed(8, 21)]).toEqual([7, 6, 9])
    expect(needed(400, 400)).toBe(2)
    expect(needed(1, 1)).toBeNull()
  })

  it('counts from the last round that was over', () => {
    expect(told('...xxx....x.....')).toEqual([[3, 4, null]])
    expect(OverBudget.spells(rounds('...xxx....x.....'))[0]).toMatchObject({
      over: 4,
      of: 13,
      within: 5,
    })
  })

  it('is over again by what came since the proof, and by nothing before it', () => {
    expect(told('xxxxxxxxxxxxxxxxxxxx..xxx')).toEqual([
      [0, 1, 21],
      [22, 24, null],
    ])
  })
})

const spellAfter = (drawn: string, repairedFrom: number) =>
  OverBudget.spells(rounds(drawn), repairedFrom).at(-1)

describe('a repair of a measurement', () => {
  it('is proven by the rounds from its commit on, and by none before it', () => {
    expect(spellAfter('...xxx..xx..', 10)).toMatchObject({ within: 2, mended: null })
    expect(spellAfter('...xxxxxx....', 10)).toMatchObject({ from: 3, within: 3, mended: 12 })
    expect(spellAfter('...xxxxxx...', 10)).toMatchObject({ within: 2, mended: null })
  })

  it('does not fail by one round that is over', () => {
    expect(spellAfter('...xxxxxx...x', 9)).toMatchObject({ mended: 10 })
    expect(spellAfter('...xxxxxx.x', 9)).toMatchObject({ again: null, mended: null })
  })

  it('fails once it is over for longer than chance explains', () => {
    expect(spellAfter('...xxxxxxxx', 9)).toMatchObject({ from: 3, again: 10, mended: null })
    expect(spellAfter('...xxxxxxxxx', 9)).toMatchObject({ again: 10 })
    expect(spellAfter('...xxxxxxxx', 10)).toMatchObject({ again: null })
  })

  it('has nothing to do with what is over only after it', () => {
    expect(spellAfter('......xx', 3)).toMatchObject({ from: 6, again: null })
  })
})
