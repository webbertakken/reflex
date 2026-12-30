import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { at, clock, course, now } from './ferry.ts'
import { Stretch } from './stretch.ts'

const HOUR = 3_600_000

const began = (hoursAgo: number, span: 1 | 7 | 30 | 365 = 1, its = clock) =>
  Stretch.of({ began: its.now - hoursAgo * HOUR }, span, its)

// docs/specs/004-interface-design/pages.md, "The news of a young project"
describe('the time that a page is about', () => {
  it.each([
    [0, 'in the first hour'],
    [1, 'in the first 2 hours'],
    [22, 'in the first 23 hours'],
    [23, 'in 24 hours'],
    [29, 'in 24 hours'],
    [30, 'in the last 6 hours'],
    [47, 'in the last 23 hours'],
    [48, 'in 24 hours'],
  ])('is as long as the project is old: %i hours', (hoursAgo, within) => {
    expect(began(hoursAgo).within).toBe(within)
  })

  it('says from when on it can be compared, which is when it is', () => {
    const { canBeCompared, isEarly } = began(3)
    expect(canBeCompared).toBe('stands beside the day before from 27 November, 17:00 on')
    expect(isEarly(1)).toBe(true)

    expect([began(29), began(30)].map((then) => then.isEarly(1))).toEqual([true, false])
  })

  it('is a day until a week can be compared', () => {
    expect(Stretch.atFirst(null, clock)).toBe(1)
    expect(Stretch.atFirst(now - 13 * 24 * HOUR, clock)).toBe(1)
    expect(Stretch.atFirst(now - 14 * 24 * HOUR, clock)).toBe(7)
  })

  it('names its hours in the time of who reads', () => {
    const there = began(10, 1, Clock.at(at('2026-11-26T00:20'), 'Europe/Amsterdam'))
    const old = began(500, 1, Clock.at(at('2026-11-26T00:20'), 'Europe/Amsterdam'))

    expect(there.ends).toEqual(['yesterday, 15:00', 'now'])
    expect(old.ends).toEqual(['yesterday, 02:00', 'now'])
    expect([old.at(0), old.at(3), old.since(3), old.during(2)]).toEqual([
      'at 01:00',
      'yesterday at 22:00',
      'since yesterday, 22:00',
      'yesterday from 23:00 to 00:00',
    ])
    expect([old.until, old.during(0)]).toEqual(['Counted until now.', 'since 01:00'])
  })

  it('names its days and its weeks', () => {
    const [week, year] = [began(500, 7), began(5000, 365)]

    expect([week.at(0), week.at(3), week.since(0), week.since(3)]).toEqual([
      'today',
      'on 23 November',
      'since today',
      'since 23 November',
    ])
    expect([week.ends, year.ends]).toEqual([
      ['21 days ago', 'today, until now'],
      ['29 weeks ago', 'this week'],
    ])
    expect(began(9000, 365).ends[0]).toBe('51 weeks ago')
  })

  it('has as many hours for what never came', () => {
    const nothing = { ...course(0), hours: [] }

    expect(began(500).each(nothing)).toHaveLength(24)
    expect(began(500).before(nothing)).toHaveLength(24)
    expect(began(3).before(nothing)).toBeNull()
  })
})
