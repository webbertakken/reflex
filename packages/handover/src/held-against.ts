import type { Compared } from '@reflex/counting'
import { capital } from './capital.ts'
import { Count } from './count.ts'
import { HowMuch, type Turn } from './how-much.ts'

/** Two counts of as many hours or days, and so the only ones that may stand side by side. */
export type SideBySide = {
  readonly now: number
  readonly was: number
  /** From when on, as in `since 01:00`, where that is not all of the span, or null. */
  readonly since: string | null
}

/** How often something came in the span and in the one before it. */
export type HeldAgainst = {
  readonly now: number
  /** Null while nothing was counted yet at that time, or not in all of its hours. */
  readonly was: number | null
  /**
   * What is known of it by some hours of the day before, as in `Since 01:00 it is 882, 42 % more than
   * in the same hours of the day before.`, or null where all or none of them are known, or nothing came in them.
   */
  readonly partly: string | null
  /** What may be drawn or told beside each other, or null while nothing of the time before is known. */
  readonly beside: SideBySide | null
  /** As in `150, was 33, 4.5 times as often`. */
  readonly says: string
  /** The same in a word or two, or null while there is nothing to hold it against. */
  readonly turn: Turn | null
}

const alone = (count: number): HeldAgainst => {
  const now = Math.round(count)
  return { now, was: null, partly: null, beside: null, says: Count.inDigits(now), turn: null }
}

const sideBySide = (
  { now, was }: Pick<Compared, 'now' | 'was'>,
  since: string | null = null,
): SideBySide => ({ now: Math.round(now), was: Math.round(was), since })

/** Visitors of some hours are worked out, and nobody is half of one, so all of these are rounded. */
export const HeldAgainst = {
  /** Beside nothing, for nobody knows what was before it. */
  alone,

  sideBySide,

  /** Beside all of the time before it. */
  whole: (compared: Pick<Compared, 'now' | 'was'>): HeldAgainst => {
    const beside = sideBySide(compared)
    const { now, was } = beside
    const counts = `${Count.inDigits(now)}, was ${Count.inDigits(was)}`
    const how = HowMuch.of(now, was)
    const turn = HowMuch.turn(now, was)
    const says = how === null ? counts : `${counts}, ${how}`
    return { now, was, partly: null, beside, says, turn }
  },

  /** The number of 24 hours, beside what is known of the hours that the day before has as well. */
  inPart: (count: number, compared: Pick<Compared, 'now' | 'was'>, since: string): HeldAgainst => {
    const beside = sideBySide(compared, since)
    const { now, was } = beside
    const often = now === 0 ? 'not one came' : `it is ${Count.inDigits(now)}`
    const than = HowMuch.beside(now, was, 'in the same hours of the day before')
    return {
      ...alone(count),
      beside,
      turn: HowMuch.turn(now, was),
      partly: now + was === 0 ? null : `${capital(since)} ${often}${than}.`,
    }
  },
} as const
