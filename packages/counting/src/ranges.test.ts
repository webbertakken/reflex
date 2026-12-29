import { describe, expect, it } from 'vitest'
import { Ranges, type InRange } from './ranges.ts'

const ENDS = [100, 500, 1000, null] as const

/** So many up to 100, up to 500, up to 1,000 and beyond that. */
const inRanges = (...counts: readonly number[]): readonly InRange[] =>
  ENDS.map((upTo, nth) => ({ from: ENDS[nth - 1] ?? 0, upTo, count: counts[nth] ?? 0 }))

// docs/specs/006-counting/names.md, "A timing"
describe('how long something takes', () => {
  it('is what a share of them took at most, as if they lay evenly within a range', () => {
    const those = inRanges(20, 40, 20, 0)

    expect(Ranges.atMost(those, 0.75)).toEqual({ value: 500, isOver: false })
    expect(Ranges.atMost(those, 0.5)).toEqual({ value: 300, isOver: false })
    expect(Ranges.atMost(those, 1)).toEqual({ value: 1000, isOver: false })
    expect(Ranges.atMost(inRanges(0, 0, 40, 0), 0.75)).toEqual({ value: 875, isOver: false })
  })

  it('is the end of the first range, for nothing takes no time at all', () => {
    expect(Ranges.atMost(inRanges(60, 20, 0, 0), 0.5)).toEqual({ value: 100, isOver: false })
  })

  it('is more than the last bound where nobody knows by how much', () => {
    expect(Ranges.atMost(inRanges(10, 0, 0, 30), 0.75)).toEqual({ value: 1000, isOver: true })
  })

  it('is not told of fewer than 20, nor of a day with fewer than 5', () => {
    expect(Ranges.atMost(inRanges(19), 0.75)).toBeNull()
    expect(Ranges.atMost(inRanges(20), 0.75)).toEqual({ value: 100, isOver: false })
    expect(Ranges.onDay(inRanges(4), 0.75)).toBeNull()
    expect(Ranges.onDay(inRanges(5), 0.75)).toEqual({ value: 100, isOver: false })
    expect(Ranges.many(inRanges(1, 2, 3, 4))).toBe(10)
  })
})

const turned = (now: readonly InRange[], before: readonly InRange[], good?: number) =>
  Ranges.turned(now, before, { good, share: 0.75 })

describe('what got slower or faster', () => {
  it('has fewer or more of them within the bound up to which it is good', () => {
    expect(turned(inRanges(50, 100, 50, 0), inRanges(50, 140, 10, 0), 500)).toBe('slower')
    expect(turned(inRanges(50, 140, 10, 0), inRanges(50, 100, 50, 0), 500)).toBe('faster')
    // All of them stay within that other bound.
    expect(turned(inRanges(50, 100, 50, 0), inRanges(50, 140, 10, 0), 1000)).toBeNull()
  })

  it('has them within the range where three of four were before, when nobody says what is good', () => {
    expect(turned(inRanges(50, 100, 50, 0), inRanges(50, 140, 10, 0))).toBe('slower')
    expect(turned(inRanges(50, 100, 0, 50), inRanges(0, 0, 0, 200))).toBe('faster')
  })

  it('moved by 5 of 100 at least, and by more than chance does', () => {
    expect(turned(inRanges(0, 9600, 400), inRanges(0, 10_000, 0), 500)).toBeNull()
    expect(turned(inRanges(0, 9400, 600), inRanges(0, 10_000, 0), 500)).toBe('slower')
    expect(turned(inRanges(0, 18, 4), inRanges(0, 20, 1), 500)).toBeNull()
  })

  it('is not told of too few on either side', () => {
    expect(turned(inRanges(0, 0, 19), inRanges(0, 200), 500)).toBeNull()
    expect(turned(inRanges(0, 0, 200), inRanges(0, 19), 500)).toBeNull()
    expect(turned(inRanges(0, 0, 200), inRanges(), 500)).toBeNull()
  })
})
