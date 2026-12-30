import { Count } from './count.ts'

/** From here on it is said by how many times, and below that as a share. */
const TWICE = 1.95

/** A share of fewer than these is no fact. */
const FEWEST = 20

/** Less than this share more or less is as many, to anybody who only looks: pulse.md, "The vital". */
const ALIKE = 5

const shareOf = (ratio: number): number => Math.min(Math.round(Math.abs(ratio - 1) * 100), 99)

const roundedOf = (ratio: number): number =>
  ratio < 9.95 ? Math.round(ratio * 10) / 10 : Math.round(ratio)

const times = (ratio: number): string => {
  const rounded = roundedOf(ratio)
  return rounded === 2 ? 'twice as often' : `${Count.inDigits(rounded)} times as often`
}

/** How much more or less in a word or two, as in `4.5 times` with an arrow that points up. */
export type Turn = { readonly to: 'up' | 'down' | null; readonly says: string }

/** Whether that is good or bad news, by what the makers say of more of it. */
export type Judged = 'better' | 'worse' | null

/** How much more or less often something came than before, as people say it. */
export const HowMuch = {
  /** Null of what did not turn, and where the makers do not say what more of it is. */
  judged: (to: Turn['to'], more: 'good' | 'bad' | null = null): Judged => {
    if (to === null || more === null) return null
    return (to === 'up') === (more === 'good') ? 'better' : 'worse'
  },

  /** Null of so few that only their counts say something. */
  of: (now: number, was: number): string | null => {
    if (now + was < FEWEST) return null
    if (was === 0) return 'and not once before'
    if (now === 0) return 'not once'

    const ratio = now / was
    if (ratio >= TWICE) return times(ratio)

    const share = shareOf(ratio)
    if (share === 0) return 'as often as before'
    return `${share} % ${ratio > 1 ? 'more' : 'less'} often`
  },

  /** How it stands beside another time, as in `, 12 % more than the day before`. */
  beside: (now: number, was: number, then: string): string => {
    if (now === was) return `, as many as ${then}`
    if (now + was < FEWEST) return `, and ${was === 0 ? 'none' : Count.inDigits(was)} ${then}`
    if (was === 0) return `, and none ${then}`
    if (now === 0) return `, and ${Count.inDigits(was)} ${then}`

    const ratio = now / was
    if (ratio >= TWICE) {
      const rounded = roundedOf(ratio)
      return `, ${rounded === 2 ? 'twice' : `${Count.inDigits(rounded)} times`} as many as ${then}`
    }
    const share = shareOf(ratio)
    if (share < ALIKE) return `, as many as ${then}`
    return `, ${share} % ${ratio > 1 ? 'more' : 'fewer'} than ${then}`
  },

  /** The same in short, for where the counts stand beside it. */
  turn: (now: number, was: number): Turn => {
    if (now === was) return { to: null, says: 'the same' }
    if (now + was < FEWEST) return { to: null, says: `was ${Count.inDigits(was)}` }
    if (was === 0) return { to: 'up', says: 'from none' }
    if (now === 0) return { to: 'down', says: 'to none' }

    const ratio = now / was
    if (ratio >= TWICE) return { to: 'up', says: `${Count.inDigits(roundedOf(ratio))} times` }
    const share = shareOf(ratio)
    return share === 0
      ? { to: null, says: 'the same' }
      : { to: ratio > 1 ? 'up' : 'down', says: `${share} %` }
  },
} as const
