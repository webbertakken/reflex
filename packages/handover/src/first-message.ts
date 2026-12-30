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

  /** Where what people do in a project would stand, and nothing of that came. A message may tell only of errors. */
  noDoings: (
    project: string,
    lastMessage: number | null,
    clock: Clock,
  ): { readonly says: Wording; readonly below: Wording } => {
    const name = { is: 'name', text: project } as const
    return lastMessage === null
      ? {
          says: say`${name} waits for its first message.`,
          below: say`What people do in it stands here by the day, from then on.`,
        }
      : {
          says: say`${name} has not told yet what people do in it.`,
          below: say`The last message came ${clock.ago(lastMessage)}. So far they tell how often it ran and what went wrong, and not what somebody did. Nothing is broken: that has to be set up once.`,
        }
  },
} as const
