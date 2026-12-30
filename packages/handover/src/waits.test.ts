import type { ProjectEvent } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { Waits } from './waits.ts'

const upTo = [5000, 15_000, 60_000, 300_000, 3_600_000, 14_400_000, undefined] as const

const timing = {
  name: 'A wait',
  means: 'How long.',
  unit: 'ms' as const,
  ranges: upTo.map((end, nth) => ({
    events: [['wait', 'took', `${nth}`] as const],
    ...(end !== undefined && { upTo: end }),
  })),
}

/** So many in each range, all of them in one hour, of as many as there were. */
const waitsOf = (counts: readonly number[], often = counts.reduce((sum, one) => sum + one, 0)) =>
  Waits.of(timing, [often, 0], ([, , type]: ProjectEvent) => [counts[Number(type)] ?? 0, 0])

const told = (...counts: readonly number[]) => {
  const waits = waitsOf(counts)
  return waits && [Waits.longest(waits), Waits.half(waits)]
}

const together = (...counts: readonly number[]) => {
  const waits = waitsOf(counts)
  return waits && Math.round(Waits.together(waits) / 60_000)
}

// docs/specs/004-interface-design/parts.md, "Held up"
describe('how long those waited that were held up', () => {
  it('is the longest of them, and what half of them stayed within', () => {
    expect(told(30)).toEqual(['up to 5 seconds', 'half of them took 5 seconds or less'])
    expect(told(10, 10, 10)).toEqual(['up to 1 minute', 'half of them took 10 seconds or less'])
    expect(told(10, 0, 20)).toEqual(['up to 1 minute', 'half of them took 30 seconds or less'])
    expect(told(10, 0, 0, 30, 1)).toEqual(['up to 1 hour', 'half of them took 3 minutes or less'])
    expect(told(0, 0, 0, 0, 0, 30)).toEqual(['up to 4 hours', 'half of them took 3 hours or less'])
    expect(told(9, 0, 0, 0, 0, 0, 30)).toEqual(['over 4 hours', 'half of them took over 4 hours'])
  })

  it('says of too few only which was the longest', () => {
    expect(told(0, 0, 0, 0, 1)).toEqual(['up to 1 hour', null])
  })

  it('is nothing where nobody timed any', () => {
    expect(told(0)).toBeNull()
    expect(Waits.of(undefined, [1], () => [1])).toBeNull()
  })

  it('knows whether nearly all of them were timed', () => {
    expect(waitsOf([9], 10)).toMatchObject({ isAll: true, timed: [9, 0] })
    expect(waitsOf([8], 10)).toMatchObject({ isAll: false })
  })

  it('goes by the geometric middle of a range to tell what held up the most in all', () => {
    expect(together(0, 0, 0, 0, 1)).toBe(17)
    expect(together(24)).toBe(1)
    expect(together(0, 0, 0, 0, 0, 0, 1)).toBe(240)
  })
})
