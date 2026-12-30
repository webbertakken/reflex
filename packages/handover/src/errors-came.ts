import type { EventNames } from '@reflex/messages'
import { Count } from './count.ts'
import { Handover } from './handover.ts'
import type { Happenings, HeldAgainst, Verdict } from './happenings.ts'
import { HowMuch } from './how-much.ts'
import { PageName } from './page-name.ts'
import type { Stretch } from './stretch.ts'
import { say, type Wording } from './wording.ts'

/** How many errors came in these hours or days, of those that somebody is to repair. */
export type ErrorsCame = HeldAgainst & {
  readonly each: readonly number[]
  /** What came of them, when they changed beyond their usual swing. */
  readonly verdict: Verdict | null
}

/** The errors of one problem in these hours or days. */
export type ErrorsOf = {
  readonly number: number
  readonly now: number
  readonly says: Wording
  /** The names of the pages on which it was met, or none where that is not told. */
  readonly pages: readonly string[]
  /** Whether it has its repair by now. */
  readonly isMended: boolean
}

/** So many problems are named, and so many pages of each. */
const MOST = 4
const PAGES = 2

/** More seldom than this an error is said by how much came between two of them. */
const TWO = 2

/** As in `18 errors in 24 hours, and 6 the day before.`, and how seldom that is beside what the project is there for. */
export const ErrorsSaid = {
  many: ({ now, was }: ErrorsCame, { within, than }: Pick<Stretch, 'within' | 'than'>): Wording =>
    say`${Count.of(now, 'error')} ${within}${was === null ? '' : HowMuch.beside(now, was, than)}.`,

  /** Each problem by what went wrong and on which pages, two at most of those. */
  problems: (erred: Happenings['erred'], names: EventNames): readonly ErrorsOf[] => {
    const nameOf = PageName.alone(names)
    return erred.slice(0, MOST).map(({ pages, isMended, now, number, ...about }) => ({
      number,
      now,
      isMended,
      says: Handover.heading({ ...about }),
      pages: [...new Set(pages.map(nameOf))].slice(0, PAGES),
    }))
  },

  /** As in `About one to every 105 turns.`, or null of none and of nearly as many errors as turns. */
  often: (
    { now }: Pick<ErrorsCame, 'now'>,
    vital: { readonly now: number; readonly noun: string | null },
  ): Wording | null => {
    const each = now === 0 ? 0 : Math.round(vital.now / now)
    return each < TWO || vital.noun === null
      ? null
      : say`About one to every ${Count.inDigits(each)} ${vital.noun}.`
  },
} as const
