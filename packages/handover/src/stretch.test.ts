import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { at, clock, course, now } from './ferry.ts'
import { Stretch } from './stretch.ts'

const HOUR = 3_600_000

const began = (hoursAgo: number, span: 1 | 7 | 30 | 365 = 1, its = clock) =>
  Stretch.of(its.now - hoursAgo * HOUR, span, its)

/** A project from long ago, of which hours were kept for so many. */
const keptFor = (hours: number) =>
  Stretch.of(now - 400 * HOUR, 1, clock, at('2026-11-26T14:00') - hours * HOUR)

// docs/specs/004-interface-design/pages.md, "The news of a young project"
describe('the time that a page is about', () => {
  it.each([
    [0, 'in the first hour'],
    [1, 'in the first 2 hours'],
    [22, 'in the first 23 hours'],
    [23, 'in 24 hours'],
    [29, 'in 24 hours'],
    [30, 'in 24 hours'],
    [47, 'in 24 hours'],
    [48, 'in 24 hours'],
  ])('is as long as the project is old: %i hours', (hoursAgo, within) => {
    expect(began(hoursAgo).within).toBe(within)
  })

  it('says from when on it can be compared, which is when it is', () => {
    const { canBeCompared, isEarly } = began(3)
    expect(canBeCompared).toBe('from 27 November, 17:00 on')
    expect(isEarly(1)).toBe(true)

    expect([began(29), began(30)].map((then) => then.isEarly(1))).toEqual([true, false])
  })

  it('goes no further back by the hour than hours were kept', () => {
    expect(keptFor(10).within).toBe('in the last 11 hours')
    expect(keptFor(10).each(course(48))).toHaveLength(11)
    expect(keptFor(10).isEarly(1)).toBe(true)
    expect(keptFor(10).isEarly(7)).toBe(false)
    expect(keptFor(31).within).toBe('in 24 hours')
    expect(keptFor(31).partly(course(48))).toBe('since 08:00')
    expect(keptFor(60).partly(course(48))).toBeNull()
    expect(keptFor(31).canBeCompared).toBe('from 26 November, 13:00 on')
    expect(keptFor(60).within).toBe('in 24 hours')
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
