const IN_MS = 86_400_000

/** A day in UTC, numbered so that each is one more than the day before. */
export type Day = number

const toText = (day: Day): string => new Date(day * IN_MS).toISOString().slice(0, 10)

/** The first day of a month. */
const firstOf = (month: number): Day => Date.UTC(Math.floor(month / 12), month % 12) / IN_MS

export const Day = {
  of: (moment: Date): Day => Math.floor(moment.getTime() / IN_MS),

  /** The moment at which a day begins, in milliseconds. */
  begins: (day: Day): number => day * IN_MS,

  /** Weeks begin on Monday, and each is one more than the week before. */
  week: (day: Day): number => Math.floor((day + 3) / 7),

  /** Each month is one more than the month before, also in January. */
  month: (day: Day): number => {
    const date = new Date(day * IN_MS)
    return date.getUTCFullYear() * 12 + date.getUTCMonth()
  },

  firstOf,

  /** As in `2026-12-26`. */
  toText,

  /** Null for what is no day. `Date.parse` takes 30 February for 2 March, so it is written back. */
  fromText: (text: string): Day | null => {
    const day = Date.parse(text) / IN_MS
    return Number.isInteger(day) && toText(day) === text ? day : null
  },

  /** As in `2026-12`. */
  monthToText: (month: number): string => toText(firstOf(month)).slice(0, 7),
} as const
