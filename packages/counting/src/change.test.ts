import { describe, expect, it } from 'vitest'
import { Change, type Compared, type SpanOfDays } from './change.ts'
import { Course } from './course.ts'

/** The last 60 days, of which these are the last; every day before them had this many. */
const course = (
  before: number,
  last: readonly number[],
  untilHour: Partial<Course['untilHour']> = {},
): Course => ({
  days: [...Array.from({ length: 60 - last.length }, () => before), ...last],
  untilHour: { 0: 0, 1: 0, 7: 0, 30: 0, ...untilHour },
  hours: [],
  year: [before, 1],
})

/** Nothing two days ago but this many each hour, and these in the last hours before the running one. */
const byHour = (before: number, last: readonly number[]): Course => ({
  ...course(1, []),
  hours: [...Array.from({ length: 49 - last.length }, () => before), ...last],
})

const compared = (more: Partial<Compared>): Compared => ({
  now: 100,
  was: 100,
  isNew: false,
  steps: Array.from({ length: 8 }, () => 0),
  ...more,
})

const changedOf = (all: readonly Compared[]) => Change.among(all, (one) => one)

// docs/specs/006-counting/changes.md, "What is compared"
describe('what is held against what', () => {
  it('is a span against the one before it, both until this hour', () => {
    const week = course(1, [2, 2, 2, 2, 2, 2, 9, 3, 3, 3, 3, 3, 3, 9], { 0: 4, 1: 1, 7: 5 })

    expect(Change.of(week, 7)).toMatchObject({ now: 22, was: 17 })
    expect(Change.of(week, 1)).toMatchObject({ now: 4, was: 1 })
    expect(Change.of(course(1, [], { 0: 1, 30: 0 }), 30)).toMatchObject({ now: 30, was: 29 })
  })

  it('goes through the days for its steps only where somebody asks for those', () => {
    const { hours, untilHour } = byHour(1, [4, 5, 6])
    const asked = {
      hours,
      untilHour,
      get days(): never {
        throw new Error('the days were asked for')
      },
    }
    const its = Change.ofHours(asked, 24)

    expect(its.now).toBe(36)
    expect(() => its.steps).toThrow('the days were asked for')
  })

  it('is so many hours against the same ones of the day before', () => {
    const hours = byHour(1, [4, 5, 6])

    expect(Change.ofHours(hours, 24)).toMatchObject({ now: 36, was: 24 })
    expect(Change.ofHours(hours, 3)).toMatchObject({ now: 15, was: 3 })
    expect(Change.ofHours(course(1, []), 24)).toMatchObject({ now: 0, was: 0 })
  })

  it('has no step of the hours that it compares', () => {
    const hours = byHour(1, [])
    const steps = (last: readonly number[]) =>
      Change.ofHours({ ...hours, days: course(0, last).days }, 24).steps.map((step) =>
        step.toFixed(2),
      )

    // Yesterday, of which the last 24 hours have a part, is no measure of how far those went.
    expect(steps([24, 72, 3])).toEqual([])
    expect(steps([4, 4, 1, 72, 3])).toEqual(['1.10', '0.00'])
    expect(Change.ofHours(hours, 24).steps).toHaveLength(8)
  })

  it('is one course with the hours of all that have any', () => {
    const both = Course.sum([byHour(1, [2]), course(1, []), byHour(3, [4])])

    expect(both.hours.slice(-3)).toEqual([4, 4, 6])
    expect(Course.sum([course(1, [])]).hours).toEqual([])
  })

  it.each<[SpanOfDays, number]>([
    [1, 8],
    [7, 6],
    [30, 0],
  ])('has the steps between the whole spans before that: %i days', (span, many) => {
    const { steps } = Change.of(course(5, []), span)

    expect(steps).toEqual(Array.from({ length: many }, () => 0))
  })

  it('has no step from before it began', () => {
    const { steps, isNew } = Change.of(course(0, [4, 4, 1, 4, 4]), 1)

    expect(isNew).toBe(false)
    expect(steps.map((step) => step.toFixed(2))).toEqual(['1.10', '1.10', '0.00'])
  })

  it.each<[string, SpanOfDays, Course, boolean]>([
    ['began in the last week', 7, course(0, [3, 3]), true],
    [
      'began in the week before',
      7,
      course(
        0,
        Array.from({ length: 14 }, () => 3),
      ),
      true,
    ],
    [
      'began before those',
      7,
      course(
        0,
        Array.from({ length: 15 }, () => 3),
      ),
      false,
    ],
    [
      'came again after a while',
      7,
      course(0, [1, ...Array.from({ length: 20 }, () => 0), 9]),
      false,
    ],
    ['was not there in the 30 days before', 30, course(0, [3, 3]), true],
    ['was there in the 30 days before', 30, course(1, []), false],
  ])('is new or not when it %s', (_, span, its, isNew) => {
    expect(Change.of(its, span).isNew).toBe(isNew)
  })
})

/** So many in each hour of the day before, and in each since then. */
const twoDays = (before: readonly number[], since: readonly number[]): Course => ({
  ...course(1, []),
  hours: [...before, ...since, 0],
})

// docs/specs/006-counting/changes.md, "When it began"
describe('the day a change began', () => {
  it.each<[string, SpanOfDays, readonly number[], number]>([
    ['within the last week', 7, [9, 11, 10, 9, 10, 11, 10, 10, 9, 11, 30, 31, 29, 14], 3],
    ['with the last week', 7, [9, 11, 10, 9, 10, 11, 10, 30, 29, 31, 30, 31, 29, 14], 6],
    ['before the last week', 7, [9, 11, 10, 9, 30, 31, 30, 32, 29, 31, 30, 31, 29, 14], 9],
    ['when it happens less often', 7, [30, 31, 29, 30, 31, 30, 29, 30, 31, 3, 2, 3, 4, 1], 4],
    ['when it stopped', 7, [30, 31, 29, 30, 31, 30, 29, 30, 31, 30, 29, 0, 0, 0], 2],
    ['today', 7, [10, 9, 11, 10, 9, 10, 11, 10, 9, 10, 11, 10, 9, 90], 0],
    ['within the last 30 days', 30, [20, ...Array.from({ length: 12 }, () => 60), 31], 12],
  ])('is found %s', (_, span, last, daysAgo) => {
    const before = last[0] ?? 0
    const today = last.at(-1) ?? 0
    const its = course(before, last, { 0: today, 1: before / 2, 7: before / 2, 30: before / 2 })

    expect(Change.beganDaysAgo(its, span)).toBe(daysAgo)
  })

  it('is today for a day against the day before', () => {
    expect(Change.beganDaysAgo(course(3, [3, 40], { 0: 40, 1: 1 }), 1)).toBe(0)
  })

  it('is never one from which on it went the other way', () => {
    const fell = course(10, [10, 10, 90, 90, 90, 90, 10, 10, 10, 10, 10, 10, 45, 5], {
      0: 5,
      1: 20,
      7: 5,
      30: 5,
    })

    expect(Change.beganDaysAgo(fell, 7)).toBe(7)
  })

  it('is the first day of the span when nothing sets another one apart', () => {
    expect(Change.beganDaysAgo(course(5, []), 7)).toBe(6)
  })
})

const weeks = (...first: readonly number[]): readonly number[] =>
  Array.from({ length: Course.weeks }, (_, nth) => first[nth] ?? 0)

describe('some courses together', () => {
  it('are one course', () => {
    const both = Course.sum([course(1, [2], { 0: 1, 7: 3 }), course(4, [5], { 0: 2, 30: 6 })])

    expect(both).toEqual({ ...course(5, [7], { 0: 3, 7: 3, 30: 6 }), year: weeks(5, 2) })
    expect(Course.sum([])).toEqual({ ...course(0, []), year: weeks() })
    expect(Course.inYear(both)).toBe(7)
  })
})

// docs/specs/006-counting/changes.md, "When it is a change"
describe('a change', () => {
  it('goes beyond the usual swing, more or less often', () => {
    const [more, less, same] = [
      compared({ now: 200 }),
      compared({ now: 30 }),
      compared({ now: 108 }),
    ]

    expect(changedOf([same, more, less])).toEqual([less, more])
  })

  it('is none for what swings so far all the time', () => {
    const wild = [0.9, 0.1, 0.8, 0.7, 0.9, 0.6, 0.8, 1]

    expect(changedOf([compared({ now: 200, steps: wild })])).toEqual([])
  })

  it('stands out although an earlier step was as large, such as a fault that was mended', () => {
    const mended = compared({ now: 10, was: 200, steps: [3, 0.1, 0, 0.1, 0, 0.1, 0.1, 0] })

    expect(changedOf([mended])).toEqual([mended])
  })

  it('has to be larger while its usual swing is not known', () => {
    const [far, near] = [
      compared({ now: 400, steps: [0, 0] }),
      compared({ now: 200, steps: [0, 0] }),
    ]

    expect(changedOf([far, near])).toEqual([far])
    expect(changedOf([compared({ now: 400, steps: [2] })])).toEqual([])
    expect(changedOf([compared({ now: 400, steps: [] })])).toHaveLength(1)
  })

  it('is larger than chance where little happened, and none below ten', () => {
    expect(changedOf([compared({ now: 8, was: 3 })])).toEqual([])
    expect(changedOf([compared({ now: 9, was: 0 })])).toEqual([])
    expect(changedOf([compared({ now: 20, was: 1 })])).toHaveLength(1)
  })

  it('is of those who did it, however often each of them did', () => {
    const byFew = compared({ now: 0, was: 201, steps: [], each: 100 })

    expect(changedOf([byFew])).toEqual([])
    expect(changedOf([{ ...byFew, each: 2 }])).toHaveLength(1)
    expect(changedOf([{ ...byFew, now: 200, was: 10, each: 40 }])).toEqual([])
  })

  it('has to go further among many than alone', () => {
    const one = compared({ now: 135 })

    expect(changedOf([one])).toEqual([one])
    expect(changedOf([one, ...Array.from({ length: 200 }, () => compared({}))])).toEqual([])
  })

  it('is not what only began', () => {
    expect(changedOf([compared({ now: 400, was: 0, isNew: true })])).toEqual([])
  })
})

// docs/specs/006-counting/changes.md, "When it began"
describe('at which hour a change began', () => {
  const day = [1, 1, 1, 1, 2, 4, 8, 20, 30, 30, 30, 30, 30, 30, 30, 20, 10, 8, 4, 2, 1, 1, 1, 1]

  it('is where it leaves the same hours of the day before', () => {
    const more = day.map((count, nth) => (nth < 18 ? count : count + 40))
    const less = day.map((count, nth) => (nth < 10 ? count : 0))

    expect(Change.beganHoursAgo(twoDays(day, more), 24)).toBe(7)
    expect(Change.beganHoursAgo(twoDays(day, less), 24)).toBe(15)
  })

  it('is before the first of them when it went that way all along', () => {
    expect(
      Change.beganHoursAgo(
        twoDays(
          day,
          day.map((count) => 3 * count),
        ),
        24,
      ),
    ).toBe(24)
    expect(Change.beganHoursAgo(twoDays(day, day), 9)).toBe(9)
  })
})
