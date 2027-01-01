import { Count } from './count.ts'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const UNITS = [
  ['day', DAY],
  ['hour', HOUR],
  ['minute', MINUTE],
  ['second', SECOND],
] as const

type Unit = (typeof UNITS)[number]

/** The largest unit of which at least one has passed, and how many whole ones did. */
const whole = (span: number): { readonly count: number; readonly unit: Unit[0] } | null => {
  const largest = UNITS.find(([, length]) => span >= length)
  return largest ? { count: Math.floor(span / largest[1]), unit: largest[0] } : null
}

/** In halves below ten, for nobody counts them above that. */
const withHalves = (count: number, one: string): string => {
  const halves = Math.round(count * 2) / 2
  const isHalf = halves < 10 && !Number.isInteger(halves)
  return isHalf ? `${Math.floor(halves)}½ ${one}s` : Count.of(Math.round(count), one)
}

/** What it is and where, for one reader. Made once for a page, for making it is what takes time. */
export type Clock = {
  readonly now: number
  /** As in `03:12`, `yesterday, 23:10`, `24 December` and `24 December 2025`. */
  readonly moment: (at: number) => string
  /** Of something that is only expected: `about 14:45`, `tomorrow`, `about 29 December`. */
  readonly toCome: (at: number) => string
  /** As in `03:12`, for somebody who knows the day. */
  readonly time: (at: number) => string
  /** As in `24 December`, whichever day it is today. */
  readonly day: (at: number) => string
  /** The same as it stands in an address: `2026-12-24`. */
  readonly date: (at: number) => string
  /** When such a day began for this reader. */
  readonly begins: (date: string) => number
  /** As in `14:03:56.123`, for somebody who knows the day. */
  readonly second: (at: number) => string
  /** As in `24 December, 14:00`. */
  readonly hour: (at: number) => string
  /** As in `24 December, 14:03:56.123`. */
  readonly exact: (at: number) => string
  /** As in `40 seconds ago`. */
  readonly ago: (at: number) => string
}

export const Clock = {
  /** The time zone with this name, or UTC when there is none: a reader can ask for anything. */
  zone: (name: string): string => {
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: name }).resolvedOptions().timeZone
    } catch {
      return 'UTC'
    }
  },

  at: (now: number, zone: string): Clock => {
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    const second = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
      hourCycle: 'h23',
    })
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: 'numeric', month: 'long' })
    // Sweden writes a day as 2026-12-26, which can be read again and begins with the year.
    const day = new Intl.DateTimeFormat('sv-SE', { timeZone: zone })

    const aheadAt = (at: number) => Date.parse(`${day.format(at)}T${second.format(at)}Z`) - at
    const today = day.format(now)
    const daysFromToday = (at: number) => (Date.parse(day.format(at)) - Date.parse(today)) / DAY
    const dateOf = (at: number) => {
      const year = day.format(at).slice(0, 4)
      return today.startsWith(year) ? date.format(at) : `${date.format(at)} ${year}`
    }

    return {
      now,

      moment: (at) => {
        const days = daysFromToday(at)
        if (days === 0) return time.format(at)
        return days === -1 ? `yesterday, ${time.format(at)}` : dateOf(at)
      },

      toCome: (at) => {
        const days = daysFromToday(at)
        if (days === 0) return `about ${time.format(at)}`
        return days === 1 ? 'tomorrow' : `about ${dateOf(at)}`
      },

      time: (at) => time.format(at),

      day: dateOf,

      date: (at) => day.format(at),

      begins: (on) => {
        // How far ahead it was in the middle of the night tells when that was, also as the clocks change.
        const midnight = Date.parse(on)
        return midnight - aheadAt(midnight - aheadAt(midnight))
      },

      second: (at) => second.format(at),

      hour: (at) => `${dateOf(at)}, ${time.format(at)}`,

      exact: (at) => `${dateOf(at)}, ${second.format(at)}`,

      ago: (at) => {
        const passed = whole(now - at)
        return passed === null ? 'just now' : `${Count.of(passed.count, passed.unit)} ago`
      },
    }
  },

  /** How long somebody was away, as they would say it: `40 minutes`, `9½ hours`, `12 days`. */
  span: (span: number): string => {
    const minutes = Math.max(1, Math.round(span / MINUTE))
    if (minutes < 60) return Count.of(minutes, 'minute')

    const hours = Math.round((span / HOUR) * 2) / 2
    return Math.round(hours) < 24 ? withHalves(hours, 'hour') : withHalves(span / DAY, 'day')
  },

  whole,
} as const
