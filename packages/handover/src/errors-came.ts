import { Count } from './count.ts'
import type { HeldAgainst, Verdict } from './happenings.ts'
import { HowMuch } from './how-much.ts'
import type { Stretch } from './stretch.ts'
import { say, type Wording } from './wording.ts'

/** How many errors came in these hours or days, of those that somebody is to repair. */
export type ErrorsCame = HeldAgainst & {
  readonly each: readonly number[]
  /** What came of them, when they changed beyond their usual swing. */
  readonly verdict: Verdict | null
}

/** More seldom than this an error is said by how much came between two of them. */
const TWO = 2

/** As in `18 errors in 24 hours, and 6 the day before.`, and how seldom that is beside what the project is there for. */
export const ErrorsSaid = {
  many: ({ now, was }: ErrorsCame, { within, than }: Pick<Stretch, 'within' | 'than'>): Wording =>
    say`${Count.of(now, 'error')} ${within}${was === null ? '' : HowMuch.beside(now, was, than)}.`,

  /** As in `About one to every 105 turns.`, or null of none and of nearly as many errors as turns. */
  often: (
    { now }: ErrorsCame,
    vital: { readonly now: number; readonly name: string },
  ): Wording | null => {
    const each = now === 0 ? 0 : Math.round(vital.now / now)
    return each < TWO ? null : say`About one to every ${Count.inDigits(each)} ${vital.name}.`
  },
} as const
