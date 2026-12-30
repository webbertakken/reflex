import { Course } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { courseOf } from './course-of-moments.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)
const now = at('2026-12-29T13:40')

// docs/specs/006-counting/counting.md, "By the hour"
describe('the course of what is kept by the hour', () => {
  it('has its days, its hours and its weeks, and how much came until this hour', () => {
    const { days, hours, untilHour, year } = courseOf(
      [
        { began: at('2026-12-22T09:00'), count: 5 },
        { began: at('2026-12-28T12:00'), count: 3 },
        { began: at('2026-12-28T13:00'), count: 7 },
        { began: at('2026-12-29T00:00'), count: 1 },
        { began: at('2026-12-29T13:00'), count: 2 },
      ],
      now,
    )

    expect([days.length, hours.length, year.length]).toEqual([Course.days, 49, Course.weeks])
    expect(days.slice(-8)).toEqual([5, 0, 0, 0, 0, 0, 10, 3])
    expect(untilHour).toEqual({ 0: 1, 1: 3, 7: 5, 30: 0 })
    expect(hours.slice(-26)).toEqual([
      3,
      7,
      ...Array.from({ length: 10 }, () => 0),
      1,
      ...Array.from({ length: 12 }, () => 0),
      2,
    ])
    expect(year.slice(-2)).toEqual([5, 13])
  })
})
