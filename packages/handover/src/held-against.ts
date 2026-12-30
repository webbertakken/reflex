import type { Compared } from '@reflex/counting'
import { capital } from './capital.ts'
import { Count } from './count.ts'
import { HowMuch, type Turn } from './how-much.ts'

/** How often something came in the span and in the one before it. */
export type HeldAgainst = {
  readonly now: number
  /** Null while nothing was counted yet at that time, or not in all of its hours. */
  readonly was: number | null
  /**
   * What is known of it by some hours of the day before, as in `Since 01:00 it is 882, 42 % more than
   * in the same hours of the day before.`, or null where all or none of them are known.
   */
  readonly partly: string | null
  /** As in `150, was 33, 4.5 times as often`. */
  readonly says: string
  /** The same in a word or two, or null while there is nothing to hold it against. */
  readonly turn: Turn | null
}

const alone = (count: number): HeldAgainst => {
  const now = Math.round(count)
  return { now, was: null, partly: null, says: Count.inDigits(now), turn: null }
}

/** Visitors of some hours are worked out, and nobody is half of one, so all of these are rounded. */
export const HeldAgainst = {
  /** Beside nothing, for nobody knows what was before it. */
  alone,

  /** Beside all of the time before it. */
  whole: (compared: Pick<Compared, 'now' | 'was'>): HeldAgainst => {
    const [now, was] = [Math.round(compared.now), Math.round(compared.was)]
    const counts = `${Count.inDigits(now)}, was ${Count.inDigits(was)}`
    const how = HowMuch.of(now, was)
    const turn = HowMuch.turn(now, was)
    return { now, was, partly: null, says: how === null ? counts : `${counts}, ${how}`, turn }
  },

  /** The number of 24 hours, beside what is known of the hours that the day before has as well. */
  inPart: (count: number, compared: Pick<Compared, 'now' | 'was'>, since: string): HeldAgainst => {
    const [now, was] = [Math.round(compared.now), Math.round(compared.was)]
    const often = now === 0 ? 'not one came' : `it is ${Count.inDigits(now)}`
    const beside = HowMuch.beside(now, was, 'in the same hours of the day before')
    return {
      ...alone(count),
      turn: HowMuch.turn(now, was),
      partly: `${capital(since)} ${often}${beside}.`,
    }
  },
} as const
