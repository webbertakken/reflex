import { describe, expect, it } from 'vitest'
import { Budget, Measured } from './measured.ts'

// docs/specs/015-measurements/measurements.md, "A round"
describe('what a measurement was', () => {
  it('stands under what is only known to be more, and over what is only known to be less', () => {
    const those: readonly Measured[] = [{ over: 50 }, { is: 50 }, { is: 7 }, { under: 50 }]

    expect(those.toSorted(Measured.inOrder)).toEqual([
      { is: 7 },
      { under: 50 },
      { is: 50 },
      { over: 50 },
    ])
    expect(those.map(Measured.bound)).toEqual([50, 50, 7, 50])
  })

  it('has a middle one', () => {
    expect(Measured.middle([{ is: 3 }])).toEqual({ is: 3 })
    expect(Measured.middle([{ is: 90 }, { is: 3 }, { is: 7 }])).toEqual({ is: 7 })
    expect(Measured.middle([{ is: 90 }, { is: 3 }, { is: 7 }, { is: 8 }])).toEqual({ is: 7.5 })
    expect(Measured.middle([{ is: 60 }, { under: 50 }])).toEqual({ under: 50 })
    expect(Measured.middle([{ over: 60 }, { is: 50 }])).toEqual({ is: 50 })
    expect(() => Measured.middle([])).toThrow('nothing was measured')
  })
})

describe('a budget', () => {
  it('is broken by more than it allows', () => {
    expect(Budget.isOver({ atMost: 50 }, { is: 50 })).toBe(false)
    expect(Budget.isOver({ atMost: 50 }, { is: 50.1 })).toBe(true)
    expect(Budget.isOver({ atLeast: 50 }, { is: 50 })).toBe(false)
    expect(Budget.isOver({ atLeast: 50 }, { is: 49.9 })).toBe(true)
  })

  it('is judged by a bound where that tells', () => {
    expect(Budget.isOver({ atMost: 50 }, { under: 50 })).toBe(false)
    expect(Budget.isOver({ atMost: 50 }, { over: 50 })).toBe(true)
    expect(Budget.isOver({ atLeast: 50 }, { under: 50 })).toBe(true)
    expect(Budget.isOver({ atLeast: 50 }, { over: 50 })).toBe(false)
  })

  it('cannot be judged by a bound on its other side', () => {
    expect(Budget.isOver({ atMost: 50 }, { under: 51 })).toBeNull()
    expect(Budget.isOver({ atMost: 50 }, { over: 49 })).toBeNull()
    expect(Budget.isOver({ atLeast: 50 }, { under: 51 })).toBeNull()
    expect(Budget.isOver({ atLeast: 50 }, { over: 49 })).toBeNull()
  })

  it('says how many times what it allows something is, whichever way is good', () => {
    expect(Budget.share({ atMost: 50 }, { is: 75 })).toBe(1.5)
    expect(Budget.share({ atLeast: 50 }, { under: 25 })).toBe(2)
    expect(Budget.share({ atMost: 0 }, { is: 0 })).toBe(1)
    expect(Budget.share({ atMost: 0 }, { is: 3 })).toBe(Infinity)
  })

  it('is the same one as long as it allows the same', () => {
    expect(Budget.isSame({ atMost: 50 }, { atMost: 50 })).toBe(true)
    expect(Budget.isSame({ atMost: 50 }, { atMost: 60 })).toBe(false)
    expect(Budget.isSame({ atMost: 50 }, { atLeast: 50 })).toBe(false)
    expect(Budget.isSame({ atMost: 50 }, null)).toBe(false)
    expect(Budget.isSame(null, null)).toBe(true)
  })
})
