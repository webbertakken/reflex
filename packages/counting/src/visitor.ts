import { Day } from './day.ts'

/** What a browser remembers of itself: three dates, and nothing that tells it from another. */
export type Memory = {
  /** The day of its last visit. */
  readonly last: Day
  /** The month of its first visit. */
  readonly first: number
  /** The month in which it began to come every month. */
  readonly since: number
}

export type PeriodName = 'Day' | 'Week' | 'Month'

/** New: never here before. Returning: here in the period just before. Regained: here before, but not just before. */
export type Kind = 'New' | 'Returning' | 'Regained'

export type VisitorWord =
  | `${PeriodName}.${Kind}`
  | 'ThreeMonthsInARow'
  | 'After1Month'
  | 'After2Months'
  | 'After3Months'

export type Visit = { readonly tells: readonly VisitorWord[]; readonly remembers: Memory }

export type Visitors = {
  readonly fresh: number
  readonly returning: number
  readonly regained: number
}

const PERIODS = ['Day', 'Week', 'Month'] as const

const KINDS = ['New', 'Returning', 'Regained'] as const

/** Each day, week and month has a number that is one more than the one before. */
const period = {
  Day: (day: Day): number => day,
  Week: Day.week,
  Month: Day.month,
} as const satisfies Record<PeriodName, (day: Day) => number>

const AFTER: readonly (VisitorWord | undefined)[] = [
  undefined,
  'After1Month',
  'After2Months',
  'After3Months',
]

/** Every word that a visit can tell. */
const words: readonly VisitorWord[] = [
  ...PERIODS.flatMap((name) => KINDS.map((kind) => `${name}.${kind}` as const)),
  'ThreeMonthsInARow',
  ...AFTER.filter((word) => word !== undefined),
]

/** What a month's first visit tells besides: how long the row is, and how long ago it joined. */
const monthTells = (month: number, { first, since }: Memory): VisitorWord[] => {
  const after = AFTER[month - first]

  return [
    ...(month - since >= 2 ? (['ThreeMonthsInARow'] as const) : []),
    ...(after === undefined ? [] : [after]),
  ]
}

export const Visitor = {
  period,
  words,

  /**
   * What a visit on this UTC day tells, each word once per period, and what is remembered after it.
   * The words are counted apart, so nothing links two visits, or two words of one visit.
   */
  visit: (memory: Memory | null, today: Day): Visit => {
    const month = period.Month(today)
    if (memory === null) {
      return {
        tells: PERIODS.map((name) => `${name}.New` as const),
        remembers: { last: today, first: month, since: month },
      }
    }

    // A clock that ran ahead and was put right: silent today, and itself again tomorrow.
    if (today < memory.last) {
      const first = Math.min(memory.first, month)
      return { tells: [], remembers: { last: today, first, since: Math.min(memory.since, month) } }
    }

    const gaps = PERIODS.map((name) => ({
      name,
      gap: period[name](today) - period[name](memory.last),
    }))
    const monthsAway = month - period.Month(memory.last)
    const remembers = { ...memory, last: today, since: monthsAway > 1 ? month : memory.since }

    return {
      tells: [
        ...gaps
          .filter(({ gap }) => gap > 0)
          .map(({ name, gap }) => `${name}.${gap === 1 ? 'Returning' : 'Regained'}` as const),
        ...(monthsAway > 0 ? monthTells(month, remembers) : []),
      ],
      remembers,
    }
  },

  /** How many different visitors a period had: each one told exactly one kind. */
  unique: ({ fresh, returning, regained }: Visitors): number => fresh + returning + regained,

  /** The share of a period's visitors who came again in the next, or null when nobody came before. */
  stayed: (seen: { readonly returning: number; readonly uniqueBefore: number }): number | null =>
    seen.uniqueBefore === 0 ? null : seen.returning / seen.uniqueBefore,
} as const
