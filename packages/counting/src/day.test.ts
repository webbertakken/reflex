import { describe, expect, it } from 'vitest'
import { Day } from './day.ts'

const day = (text: string) => Day.fromText(text) ?? Number.NaN

describe('Day', () => {
  it('begins at midnight in UTC, wherever the clock stands', () => {
    expect(Day.of(new Date('2026-12-25T23:59:59.999Z'))).toBe(day('2026-12-25'))
    expect(Day.of(new Date('2026-12-26T00:59:00+01:00'))).toBe(day('2026-12-25'))
    expect(Day.of(new Date('2026-12-26T00:00:00Z'))).toBe(day('2026-12-26'))
  })

  it('is one more than the day before, also across the new year', () => {
    expect(day('2027-01-01') - day('2026-12-31')).toBe(1)
  })

  it('reads as it is written', () => {
    expect(Day.toText(day('2028-02-29'))).toBe('2028-02-29')
  })

  it.each(['2026-02-30', '2026-13-01', '2026-2-3', '2026-02', '+002026-12-26', 'today', ''])(
    'is no day: %j',
    (text) => {
      expect(Day.fromText(text)).toBeNull()
    },
  )
})

describe('the week of a day', () => {
  it('begins on Monday', () => {
    const [saturday, sunday, monday] = ['2026-12-26', '2026-12-27', '2026-12-28'].map((text) =>
      Day.week(day(text)),
    )

    expect(sunday).toBe(saturday)
    expect(monday).toBe(Day.week(day('2026-12-27')) + 1)
  })
})

describe('the month of a day', () => {
  it('is one more than the month before, also across the new year', () => {
    expect(Day.month(day('2027-01-01')) - Day.month(day('2026-12-31'))).toBe(1)
    expect(Day.month(day('2026-12-01'))).toBe(Day.month(day('2026-12-31')))
  })

  it('begins at midnight on its first day, also in January and in a leap year', () => {
    const begins = ['2026-12-26', '2027-01-31', '2028-02-29'].map((text) =>
      new Date(Day.begins(Day.firstOf(Day.month(day(text))))).toISOString(),
    )

    expect(begins).toEqual([
      '2026-12-01T00:00:00.000Z',
      '2027-01-01T00:00:00.000Z',
      '2028-02-01T00:00:00.000Z',
    ])
  })

  it('reads as it is written', () => {
    expect(Day.monthToText(Day.month(day('2026-01-31')))).toBe('2026-01')
    expect(Day.monthToText(Day.month(day('2026-12-01')))).toBe('2026-12')
  })
})
