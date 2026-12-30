import type { MessagesTaken } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { Times } from './times.ts'
import { say, type Wording } from './wording.ts'

/** From this share on of what a project may tell, a page says so. */
const NEAR = 0.8

/** More than this are counted by some of them that stand for all. */
const COUNTED_ONE_BY_ONE = 1000

const IN_THREE_DIGITS = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 3 })

const about = (count: number): string =>
  count < COUNTED_ONE_BY_ONE ? Count.inDigits(count) : `about ${IN_THREE_DIGITS.format(count)}`

/** What a project uses of the messages that it may tell: docs/specs/014-accounts/accounts.md, "What it may cost". */
export const MessagesOfMonth = {
  /** From which share on a page says so, as in `80 %`. */
  near: `${100 * NEAR} %`,

  /** As in `About 812,000 messages.`, where the month and how many there may be are said already. */
  says: ({ came, refused }: MessagesTaken): Wording => {
    const told = say`${capital(about(came))} ${came === 1 ? 'message' : 'messages'}.`
    const more = `${capital(about(refused))} more ${refused === 1 ? 'was' : 'were'} refused.`
    return refused === 0 ? told : say`${told} ${more}`
  },

  /** The same beside how many it may tell, for a page of all projects, or null while there is room. */
  nearing: (
    project: string,
    { month, nearest }: MessagesTaken,
    most: number,
    clock: Clock,
  ): Wording | null => {
    if (nearest < NEAR * most) return null
    const all = `${Count.inDigits(most)} messages that it may send ${Times.within({ month }, clock.now)}`
    return nearest < most
      ? say`${project} sent ${about(nearest)} of the ${all}. After those the rest is refused.`
      : say`${project} sent all ${all}, so the rest is refused.`
  },

  /** What follows from their number where that stands already, or null while there is room. */
  follows: ({ nearest }: MessagesTaken, most: number): Wording | null => {
    if (nearest < NEAR * most) return null
    return nearest < most
      ? say`That is most of what it may send. After that the rest is refused.`
      : say`That is all that it may send, so the rest is refused.`
  },
} as const
