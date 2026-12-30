import { describe, expect, it } from 'vitest'
import { HowBad } from './how-bad.ts'

const turns = { count: 2600, kinds: new Set(['Turn']) }
const cutOff = { name: 'cut off', count: 217, kinds: ['Turn'], isLate: false }
const waited = { name: 'waited', count: 259, kinds: ['Turn'], isLate: true }
const slow = { name: 'slow', count: 54, kinds: ['Switch'], isLate: false }
const refused = { name: 'refused', count: 13, kinds: ['Turn'], isLate: false }
const lost = { name: 'lost', count: 4, kinds: ['Turn'], isLate: false }

const namesOf = (all: readonly (typeof cutOff)[], thereFor: Parameters<typeof HowBad.first>[0]) =>
  all.toSorted(HowBad.first(thereFor)).map(({ name }) => name)

// docs/specs/006-counting/names.md, "What did the most harm"
describe('what did the most harm', () => {
  it('is what never got done, before what was only late, however often that came', () => {
    expect(namesOf([waited, cutOff], turns)).toEqual(['cut off', 'waited'])
  })

  it('is what hits the most of what the project is there for, and what nobody can hold against that before what is rarer than one in a hundred', () => {
    expect(namesOf([waited, refused, slow, cutOff], turns)).toEqual([
      'cut off',
      'slow',
      'refused',
      'waited',
    ])
  })

  it('is nothing that hardly ever came, where something came often', () => {
    expect(namesOf([lost, waited], turns)).toEqual(['waited', 'lost'])
  })

  it('is felt from one in twenty on, and from three times on', () => {
    expect([4, 5].map((count) => HowBad.isFelt(count, 100))).toEqual([false, true])
    expect([2, 3].map((count) => HowBad.isFelt(count, 4))).toEqual([false, true])
  })

  it('goes by nothing but whether it was late where nobody knows how much there was', () => {
    const unknown = { ...turns, count: null }

    expect(HowBad.among(cutOff, unknown)).toBe(HowBad.among(slow, unknown))
    expect(HowBad.among(waited, unknown)).toBeGreaterThan(HowBad.among(slow, unknown))
    expect(HowBad.among({ ...cutOff, count: 0 }, turns)).toBe(HowBad.among(slow, turns))
  })
})
