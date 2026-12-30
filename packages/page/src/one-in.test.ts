import { describe, expect, it } from 'vitest'
import { oneIn } from './one-in.ts'

const drawn = (each: number): string => oneIn(each)?.html ?? ''
const dotsIn = (each: number): number => drawn(each).match(/h0/g)?.length ?? 0

// docs/specs/004-interface-design/parts.md, "How many meet it"
describe('one in so many', () => {
  it.each([3, 10, 16, 49, 100])('is as many dots, of which one is filled: %i', (each) => {
    expect(dotsIn(each)).toBe(each)
    expect(drawn(each)).toContain('class="it" d="M4 4h0"')
  })

  it('has rows that are full, so that they can be counted', () => {
    expect(drawn(16)).toContain('width="90" height="18"')
    expect(drawn(49)).toContain('width="180" height="27"')
  })

  it('is only told where dots show nothing: of nearly all, and of more than a hundred', () => {
    expect(oneIn(2)).toBeNull()
    expect(oneIn(101)).toBeNull()
  })
})
