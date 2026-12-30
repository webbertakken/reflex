import type { Chosen, FaultOrder, Stretches, WhichLine } from '@reflex/ledger'
import type { LinesQuery } from './lines-head.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** From how long a time on the counts of whole hours are exact enough. */
const LONG = 48 * HOUR

/** How many columns there are at most in a time that somebody made up. */
const COLUMNS = 96

/** How long a column of it is, so that the columns fall on the marks of a clock. */
const ROUND = [
  ...[1, 2, 3, 5, 10, 15, 20, 30].map((minutes) => minutes * MINUTE),
  ...[1, 2, 3, 4, 6, 8, 12, 24].map((hours) => hours * HOUR),
]

/** How long the time is that somebody asks for by a word, and in how many columns it is shown. */
export const WITHIN = {
  '15m': { long: 15 * MINUTE, columns: 15, says: '15 minutes' },
  '1h': { long: HOUR, columns: 60, says: 'hour' },
  '24h': { long: DAY, columns: 96, says: '24 hours' },
  '7d': { long: 7 * DAY, columns: 84, says: '7 days' },
  '30d': { long: 30 * DAY, columns: 90, says: '30 days' },
} as const

export type Within = keyof typeof WITHIN

/** What a reader looks for among lines or faults, as it stands in the address of a page. */
export type LinesAsked = Chosen & {
  readonly within: Within | null
  readonly since: number | null
  readonly until: number | null
  readonly words: string | null
}

export type FaultsLookedFor = LinesAsked & {
  readonly order: FaultOrder
  /** Whether those that are resolved or ignored are meant as well. */
  readonly withAll: boolean
}

/** How many of the lines around one to show. */
export type AroundLookedAt = {
  readonly around: 'same' | 'every' | null
  readonly earlier: number
  readonly later: number
  /** All of that, as it stands in the address. */
  readonly query: LinesQuery
}

/** The same of the page of a line, which always shows some. */
export type LineLookedAround = AroundLookedAt & { readonly around: 'same' | 'every' }

/** The same, and which line of a fault to show. */
export type LineLookedAt = AroundLookedAt & { readonly which: WhichLine }

/** The time that a page is about, cut into the columns of its strip. */
export type LinesTime = Stretches & { readonly within: Within | null }

export const LinesTime = {
  /** Without a word or a moment it is the last 24 hours. The running minute, quarter or hour belongs to it. */
  of: (
    { within, since, until }: Pick<LinesAsked, 'within' | 'since' | 'until'>,
    now: number,
  ): LinesTime => {
    if (since === null && until === null) {
      const word = within ?? '24h'
      const { long, columns } = WITHIN[word]
      const grain = Math.min(HOUR, Math.max(MINUTE, long / columns))
      const end = now - (now % grain) + grain
      return { within: word, since: end - long, stretch: long / columns, many: columns }
    }

    const to = until ?? now
    const from = Math.min(since ?? to - DAY, to - MINUTE)
    const grain = to - from > LONG ? HOUR : MINUTE
    const start = from - (from % grain)
    const least = Math.max(grain, (to - start) / COLUMNS)
    const stretch = ROUND.find((one) => one >= least) ?? Math.ceil(least / DAY) * DAY
    return { within: null, since: start, stretch, many: Math.ceil((to - start) / stretch) }
  },
} as const
