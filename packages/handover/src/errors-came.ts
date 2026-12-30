import type { EventNames } from '@reflex/messages'
import { Count } from './count.ts'
import { ErrorsTold } from './errors-told.ts'
import { capital, Handover } from './handover.ts'
import type { Happenings, HeldAgainst } from './happenings.ts'
import { Harm } from './harm.ts'
import { PageName } from './page-name.ts'
import type { Stretch } from './stretch.ts'
import { say, type Wording } from './wording.ts'

/** The errors of a problem in these hours or days that has its repair by now. */
export type ErrorsOf = {
  readonly number: number
  readonly now: number
  readonly says: Wording
  /** The names of the pages on which it was met, or none where that is not told. */
  readonly pages: readonly string[]
}

/** All errors of these hours or days in one sentence, for each open problem is told by what it did. */
export type ErrorsInAll = {
  readonly said: Wording
  readonly repaired: readonly ErrorsOf[]
}

/** So many problems are named, and so many pages of each. */
const MOST = 4
const PAGES = 2

/** More seldom than this an error is said by how much came between two of them. */
const TWO = 2

const sumOf = (erred: Happenings['erred']): number => erred.reduce((sum, { now }) => sum + now, 0)

export const ErrorsSaid = {
  /** As in `In 24 hours: 2 errors, the last one 3 hours ago, and 588 of what is repaired by now. The day before it was 40.` */
  inAll: (
    { was }: HeldAgainst,
    erred: Happenings['erred'],
    { within, than }: Pick<Stretch, 'within' | 'than'>,
    names: EventNames,
  ): ErrorsInAll => {
    const nameOf = PageName.alone(names)
    const mended = erred.filter(({ open }) => open === null)
    const [all, over] = [sumOf(erred), sumOf(mended)]
    const open = erred.flatMap((one) => one.open ?? [])
    // Of one problem its own line says when it came last.
    const last = open.length > 1 ? Harm.lastOfAll(open) : null
    const many =
      all === 0
        ? say`No error ${within}`
        : say`${capital(within)}: ${ErrorsTold.of({ open: all - over, mended: over, last, problems: open.length })}`
    const before = was === null ? '' : ` ${capital(than)} it was ${Count.inDigits(was)}.`
    return {
      said: say`${many}.${before}`,
      // Each by what went wrong and on which pages.
      repaired: mended.slice(0, MOST).map(({ pages, now, number, ...about }) => ({
        number,
        now,
        says: Handover.heading(about),
        pages: [...new Set(pages.map(nameOf))].slice(0, PAGES),
      })),
    }
  },

  /** As in `About one to every 105 turns.`, or null of none and of nearly as many errors as turns. */
  often: (
    { now }: Pick<HeldAgainst, 'now'>,
    vital: { readonly now: number; readonly noun: string | null },
  ): Wording | null => {
    const each = Math.round(vital.now / now)
    return each < TWO || vital.noun === null
      ? null
      : say`About one to every ${Count.inDigits(each)} ${vital.noun}.`
  },
} as const
