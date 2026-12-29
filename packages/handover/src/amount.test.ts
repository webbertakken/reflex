import { describe, expect, it } from 'vitest'
import { Amount } from './amount.ts'

describe('an amount', () => {
  it('is said with its unit, and as a bound where no more is known', () => {
    expect(Amount.of({ is: 54 }, 'ms')).toBe('54 ms')
    expect(Amount.of({ under: 50 }, 'ms')).toBe('under 50 ms')
    expect(Amount.of({ over: 3 }, 's')).toBe('over 3 s')
    expect(Amount.of({ is: 5 }, '%')).toBe('5%')
    expect(Amount.of({ is: 212 }, null)).toBe('212')
  })

  it('is whole from a hundred on, and in three figures below that', () => {
    const amounts = [1853.6, 100.4, 38.44, 0.012_34, 0].map((is) => Amount.of({ is }, null))

    expect(amounts).toEqual(['1,854', '100', '38.4', '0.0123', '0'])
  })

  it('stands beside what is allowed', () => {
    expect(Amount.beside({ is: 73 }, { atMost: 50 }, 'ms')).toBe('73 of 50 ms')
    expect(Amount.beside({ is: 73 }, { atLeast: 90 }, null)).toBe('73 of at least 90')
    expect(Amount.beside({ is: 73 }, null, 'ms')).toBe('73 ms')
    expect(Amount.allowed({ atLeast: 4000 }, 'a second')).toBe('at least 4,000 a second')
  })
})
