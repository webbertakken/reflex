import { describe, expect, it } from 'vitest'
import { Course } from './course.ts'

const course = (count: number, more: Partial<Course> = {}): Course => ({
  days: Array.from({ length: Course.days }, () => count),
  untilHour: { 0: count, 1: count, 7: count, 30: count },
  hours: Array.from({ length: Course.hours + 1 }, () => count),
  year: Array.from({ length: Course.weeks }, () => count),
  ...more,
})

describe('the sum of some courses', () => {
  it('is what they come to in each hour, day and week', () => {
    expect(Course.sum([course(1), course(2), course(4)])).toEqual(course(7))
  })

  it('makes no new list of what one did alone, for a page asks for tens of thousands', () => {
    const one = course(3)
    const { days, hours, year } = Course.sum([one])

    expect(days).toBe(one.days)
    expect(hours).toBe(one.hours)
    expect(year).toBe(one.year)
  })

  it('leaves each of them as it was', () => {
    const [one, other] = [course(1), course(2)]
    Course.sum([one, other])

    expect([one, other]).toEqual([course(1), course(2)])
  })

  it('has the hours of the last one that has any, and a year of one number as its first week', () => {
    const [long, short, none] = [course(1), course(2, { hours: [5, 6] }), course(4, { hours: [] })]

    expect(Course.sum([long, short, none]).hours).toEqual([6, 7])
    expect(Course.sum([none, none]).hours).toEqual([])
    expect(Course.sum([course(1, { year: [9] })]).year).toEqual([
      9,
      ...Array.from({ length: Course.weeks - 1 }, () => 0),
    ])
  })

  it('is known since the first moment at which any of them was', () => {
    const known = [2000, null, 1000].map((knownSince) => course(1, { knownSince }))

    expect(Course.sum([course(1)])).not.toHaveProperty('knownSince')
    expect(Course.sum(known).knownSince).toBe(1000)
  })
})
