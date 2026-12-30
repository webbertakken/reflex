import { describe, expect, it } from 'vitest'
import { FirstCame } from './first-came.ts'

const now = Date.parse('2026-12-26T08:40:00Z')

const lateOf = (...days: readonly number[]) =>
  FirstCame.late({ days }, { days: days.map(() => 100) }, days.length, now)

// docs/specs/004-interface-design/parts.md, "What is done"
describe('what is told for a shorter time than the rest', () => {
  it('says since when, where chance hardly explains that none came before', () => {
    expect(lateOf(0, 0, 0, 16)).toBe(
      'The first of them came today, so those before it are not told.',
    )
    expect(lateOf(0, 0, 9, 7)).toBe(
      'The first of them came on 25 December, so those before it are not told.',
    )
  })

  it('says nothing of what came all along, of few, and of what never came', () => {
    expect(lateOf(1, 0, 0, 16)).toBeNull()
    expect(lateOf(0, 0, 0, 2)).toBeNull()
    expect(lateOf(0, 0, 0, 0)).toBeNull()
  })

  it('says nothing where hardly anything else came before it either', () => {
    const [days, all] = [{ days: [0, 5, 5, 1] }, { days: [1, 40, 60, 20] }]

    expect(FirstCame.late(days, all, 4, now)).toBeNull()
  })

  it('goes by the days that are asked for', () => {
    expect(FirstCame.late({ days: [0, 0, 0, 16] }, { days: [9, 9, 9, 9] }, 1, now)).toBeNull()
  })
})
