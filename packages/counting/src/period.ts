import { Day } from './day.ts'

/** A day, a week or a month in UTC, by its number. */
export type Period =
  | { readonly day: number }
  | { readonly week: number }
  | { readonly month: number }

const WEEK = /^(\d{4})-W(\d\d)$/

/** Weeks begin on Monday, and the first of all days was a Thursday. */
const mondayOf = (week: number): Day => week * 7 - 3

/** A week belongs to the year that has its Thursday, as ISO 8601 has it. */
const weekToText = (week: number): string => {
  const thursday = mondayOf(week) + 3
  const year = Day.toText(thursday).slice(0, 4)
  const nth = Math.floor((thursday - Number(Day.fromText(`${year}-01-01`))) / 7) + 1
  return `${year}-W${String(nth).padStart(2, '0')}`
}

const weekFromText = (text: string): number | null => {
  const [, year, nth] = WEEK.exec(text) ?? []
  // The fourth of January is always in the first week.
  const first = Day.fromText(`${year}-01-04`)
  if (first === null) return null

  const week = Day.week(first) + Number(nth) - 1
  return weekToText(week) === text ? week : null
}

export const Period = {
  /** From its first day up to that of the next. */
  days: (period: Period): { readonly from: Day; readonly to: Day } => {
    if ('day' in period) return { from: period.day, to: period.day + 1 }
    return 'week' in period
      ? { from: mondayOf(period.week), to: mondayOf(period.week + 1) }
      : { from: Day.firstOf(period.month), to: Day.firstOf(period.month + 1) }
  },

  /** The one that ended so many periods before this one did. */
  before: (period: Period, many = 1): Period => {
    if ('day' in period) return { day: period.day - many }
    return 'week' in period ? { week: period.week - many } : { month: period.month - many }
  },

  /** The last month, the last week and the last day that were over when this one began. */
  overBefore: (
    day: Day,
  ): { readonly month: Period; readonly week: Period; readonly day: Period } => ({
    month: { month: Day.month(day) - 1 },
    week: { week: Day.week(day) - 1 },
    day: { day: day - 1 },
  }),

  /** As in `2026-12-26`, `2026-W52` and `2026-12`. */
  toText: (period: Period): string => {
    if ('day' in period) return Day.toText(period.day)
    return 'week' in period ? weekToText(period.week) : Day.monthToText(period.month)
  },

  /** Null for what is none, such as a thirteenth month or a week that its year does not have. */
  fromText: (text: string): Period | null => {
    const [day, week, first] = [Day.fromText(text), weekFromText(text), Day.fromText(`${text}-01`)]
    if (day !== null) return { day }
    if (week !== null) return { week }
    return first === null ? null : { month: Day.month(first) }
  },
} as const
