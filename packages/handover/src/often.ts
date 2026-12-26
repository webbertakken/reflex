import { Count } from './count.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const MONTH = ['a month', 30 * DAY] as const

const SHORTER = [
  ['an hour', HOUR],
  ['a day', DAY],
  ['a week', 7 * DAY],
] as const

/** How many come in so long. A rate is a fraction, and 24 a day is not quite 1 an hour in those. */
const manyIn = (span: number, rate: number): number => Number((rate * span).toFixed(6))

/** How often errors come, by how many there are in a millisecond. */
export const Often = {
  /** Whether fewer than one comes in a month. */
  isHardlyEver: (rate: number): boolean => manyIn(MONTH[1], rate) < 1,

  /** In the shortest time that has one, as in `34 more errors` and `an hour`. */
  of: (rate: number) => {
    const [each, unit] = SHORTER.find(([, span]) => manyIn(span, rate) >= 1) ?? MONTH
    const count = Math.round(manyIn(unit, rate))
    const more = count === 1 ? '1 more error' : `${Count.inDigits(count)} more errors`
    return { count, more, each }
  },
} as const
