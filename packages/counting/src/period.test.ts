import { describe, expect, it } from 'vitest'
import { Day } from './day.ts'
import { Period } from './period.ts'

const day = (text: string): Day => Number(Day.fromText(text))
const daysOf = (text: string): string[] => {
  const period = Period.fromText(text)
  if (period === null) throw new Error(`${text} is no period`)
  const { from, to } = Period.days(period)
  return [Day.toText(from), Day.toText(to)]
}

describe('a day, a week or a month', () => {
  it.each([
    ['2026-12-26', '2026-12-26', '2026-12-27'],
    ['2026-12', '2026-12-01', '2027-01-01'],
    ['2026-W52', '2026-12-21', '2026-12-28'],
    // The year 2026 has 53 weeks, for it begins and ends on a Thursday.
    ['2026-W53', '2026-12-28', '2027-01-04'],
    ['2026-W01', '2025-12-29', '2026-01-05'],
    ['2027-W01', '2027-01-04', '2027-01-11'],
  ])('%s has its days', (text, from, to) => {
    expect(daysOf(text)).toEqual([from, to])
  })

  it('reads as it is written, every week of twenty years', () => {
    for (let at = day('2020-01-01'); at < day('2040-01-01'); at += 7) {
      const text = Period.toText({ week: Day.week(at) })
      expect(Period.fromText(text)).toEqual({ week: Day.week(at) })
    }
    expect(Period.toText({ day: day('2026-12-26') })).toBe('2026-12-26')
    expect(Period.toText({ month: 2026 * 12 + 11 })).toBe('2026-12')
  })

  it.each([
    '',
    '2026',
    '2026-13',
    '2026-02-30',
    '2027-W53',
    '2026-W00',
    '2026-W5',
    'x2026-W05',
    '2026-W052',
  ])('is not %j', (text) => {
    expect(Period.fromText(text)).toBeNull()
  })

  it('comes after others of its kind', () => {
    expect(Period.before({ day: 9 })).toEqual({ day: 8 })
    expect(Period.before({ week: 9 }, 2)).toEqual({ week: 7 })
    expect(Period.before({ month: 9 }, 3)).toEqual({ month: 6 })
  })
})
