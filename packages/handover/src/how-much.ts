import { Count } from './count.ts'

/** A share of fewer than these is no fact. */
const FEWEST = 20

const times = (ratio: number): string => {
  const rounded = ratio < 9.95 ? Math.round(ratio * 10) / 10 : Math.round(ratio)
  return rounded === 2 ? 'twice as often' : `${Count.inDigits(rounded)} times as often`
}

/** How much more or less often something came than before, as people say it. */
export const HowMuch = {
  /** Null of so few that only their counts say something. */
  of: (now: number, was: number): string | null => {
    if (now + was < FEWEST) return null
    if (was === 0) return 'and not once before'
    if (now === 0) return 'not once'

    const ratio = now / was
    if (ratio >= 1.95) return times(ratio)

    const share = Math.min(Math.round(Math.abs(ratio - 1) * 100), 99)
    if (share === 0) return 'as often as before'
    return `${share} % ${ratio > 1 ? 'more' : 'less'} often`
  },
} as const
