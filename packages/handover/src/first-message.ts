import type { News } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { say, type Wording } from './wording.ts'

/** What is said of a project before its first message, wherever it stands: docs/specs/014-accounts/accounts.md, "The first minute". */
export const FirstMessage = {
  /** Whether it never told anything. What told something once is silent, and what is only measured never tells a message. */
  isAwaited: ({ lastMessage, measured }: Pick<News, 'lastMessage' | 'measured'>): boolean =>
    lastMessage === null && measured === null,

  /** Beside the name of the project. */
  says: say`It waits for its first message.`,

  /** The same where somebody asks since when. */
  since: (at: number, clock: Clock): Wording =>
    say`It has waited for its first message since ${clock.moment(at)}.`,
} as const
