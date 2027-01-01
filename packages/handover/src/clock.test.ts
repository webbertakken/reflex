import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'

const at = (moment: string) => Date.parse(moment)

const morning = Clock.at(at('2026-12-26T08:40:00+01:00'), 'Europe/Amsterdam')

describe('a time zone', () => {
  it('is the one with that name, or UTC when nobody knows it', () => {
    const zones = ['Europe/Amsterdam', 'Mars/Olympus', '', 'UTC'].map(Clock.zone)

    expect(zones).toEqual(['Europe/Amsterdam', 'UTC', 'UTC', 'UTC'])
  })
})

describe('a moment', () => {
  it.each([
    ['2026-12-26T03:12:00+01:00', '03:12'],
    ['2026-12-26T00:00:00+01:00', '00:00'],
    ['2026-12-25T23:59:59+01:00', 'yesterday, 23:59'],
    ['2026-12-25T00:00:00+01:00', 'yesterday, 00:00'],
    ['2026-12-24T23:59:59+01:00', '24 December'],
    ['2026-01-01T00:00:00+01:00', '1 January'],
    ['2025-12-31T23:59:59+01:00', '31 December 2025'],
  ])('is told as its reader would: %s', (moment, told) => {
    expect(morning.moment(at(moment))).toBe(told)
  })

  // There it is still the evening of the 25th.
  it('is told in the time of its reader, wherever the server stands', () => {
    const elsewhere = Clock.at(at('2026-12-26T08:40:00+01:00'), 'America/Los_Angeles')

    expect(elsewhere.moment(at('2026-12-26T03:12:00+01:00'))).toBe('18:12')
    expect(elsewhere.moment(at('2026-12-25T23:00:00+01:00'))).toBe('14:00')
    expect(elsewhere.moment(at('2026-12-25T08:30:00+01:00'))).toBe('yesterday, 23:30')
  })

  // A day of 23 hours: 24 hours before half past midnight is no longer yesterday.
  it('knows yesterday also after the night in which summer time began', () => {
    const monday = Clock.at(at('2026-03-30T00:30:00+02:00'), 'Europe/Amsterdam')

    expect(monday.moment(at('2026-03-29T12:00:00+02:00'))).toBe('yesterday, 12:00')
    expect(monday.moment(at('2026-03-28T23:30:00+01:00'))).toBe('28 March')
  })
})

describe('a moment to come', () => {
  it.each([
    ['2026-12-26T14:45:00+01:00', 'about 14:45'],
    ['2026-12-27T00:10:00+01:00', 'tomorrow'],
    ['2026-12-28T00:10:00+01:00', 'about 28 December'],
    ['2027-03-03T09:00:00+01:00', 'about 3 March 2027'],
  ])('is only told roughly: %s', (moment, told) => {
    expect(morning.toCome(at(moment))).toBe(told)
  })
})

describe('how long ago', () => {
  const now = at('2026-12-26T08:40:00Z')
  const clock = Clock.at(now, 'UTC')

  it.each([
    [0, 'just now'],
    [999, 'just now'],
    [1000, '1 second ago'],
    [59_999, '59 seconds ago'],
    [60_000, '1 minute ago'],
    [3_599_999, '59 minutes ago'],
    [7_200_000, '2 hours ago'],
    [86_400_000, '1 day ago'],
    [86_400_000 * 40, '40 days ago'],
  ])('is told in whole units that have passed: %i ms', (passed, told) => {
    expect(clock.ago(now - passed)).toBe(told)
  })

  it('is now, when the sender has a clock that runs ahead', () => {
    expect(clock.ago(now + 5000)).toBe('just now')
  })
})

describe('Clock.span', () => {
  it.each([
    [0, '1 minute'],
    [89_000, '1 minute'],
    [40 * 60_000, '40 minutes'],
    [59.6 * 60_000, '1 hour'],
    [1.5 * 3_600_000, '1½ hours'],
    [9.4 * 3_600_000, '9½ hours'],
    [9.8 * 3_600_000, '10 hours'],
    [14.5 * 3_600_000, '15 hours'],
    [23.9 * 3_600_000, '1 day'],
    [2.5 * 86_400_000, '2½ days'],
    [30.4 * 86_400_000, '30 days'],
  ])('tells %i ms as a person would', (span, told) => {
    expect(Clock.span(span)).toBe(told)
  })
})

describe('a day', () => {
  const amsterdam = Clock.at(Date.parse('2026-12-31T23:30:00Z'), 'Europe/Amsterdam')

  it('is called in an address by the calendar of its reader', () => {
    expect(amsterdam.date(amsterdam.now)).toBe('2027-01-01')
  })

  it.each([
    ['2026-12-31', '2026-12-30T23:00:00Z'],
    ['2026-07-01', '2026-06-30T22:00:00Z'],
    // Summer time begins and ends in the night after these began.
    ['2026-03-29', '2026-03-28T23:00:00Z'],
    ['2026-03-30', '2026-03-29T22:00:00Z'],
    ['2026-10-25', '2026-10-24T22:00:00Z'],
    ['2026-10-26', '2026-10-25T23:00:00Z'],
  ])('begins at its own midnight, also as the clocks change: %s', (date, began) => {
    expect(new Date(amsterdam.begins(date))).toEqual(new Date(began))
  })

  it('begins later in the west', () => {
    const pier = Clock.at(amsterdam.now, 'America/New_York')
    expect(new Date(pier.begins('2026-12-31'))).toEqual(new Date('2026-12-31T05:00:00Z'))
  })
})
