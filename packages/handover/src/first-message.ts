import type { Heard, News } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { say, type Wording } from './wording.ts'

/** What a test told is no word of the project, and still somebody may look for it. */
const checkOf = (at: number | undefined, clock: Clock): string =>
  at === undefined ? '' : `Only a check came yet, on ${clock.day(at)}. `

/** What is said of a project before its first message, wherever it stands: docs/specs/014-accounts/accounts.md, "The first minute". */
export const FirstMessage = {
  /** Whether it never told anything by itself, for a test is no message of it. What told something once is silent, and what is only measured never tells a message. */
  isAwaited: ({
    lastMessage,
    measured,
    reports,
    hasNotes,
  }: Pick<News, 'lastMessage' | 'measured' | 'reports' | 'hasNotes'>): boolean =>
    lastMessage === null &&
    measured === null &&
    !hasNotes &&
    // Whoever was written to has something to read.
    Object.values(reports).every(({ all }) => all === 0),

  /** Beside the name of the project. */
  says: say`It waits for its first message.`,

  /** The same with what a test told, so that nobody looks for what it did. */
  checked: ({ onlyChecked }: Pick<Heard, 'onlyChecked'>, clock: Clock): Wording =>
    say`${checkOf(onlyChecked, clock)}${FirstMessage.says}`,

  /** The same where somebody asks since when. */
  since: (
    { since, onlyChecked }: Pick<Heard, 'onlyChecked'> & { readonly since: number },
    clock: Clock,
  ): Wording =>
    say`${checkOf(onlyChecked, clock)}It has waited for its first message since ${clock.moment(since)}.`,

  /** Where what people do in a project would stand, and nothing of that came. A message may tell only of errors. */
  noDoings: (
    project: string,
    { lastMessage, onlyChecked }: Heard,
    clock: Clock,
  ): { readonly says: Wording; readonly below: Wording } => {
    const name = { is: 'name', text: project } as const
    return lastMessage === null
      ? {
          says: say`${name} waits for its first message.`,
          below: say`${checkOf(onlyChecked, clock)}What people do in it stands here by the day, from then on.`,
        }
      : {
          says: say`${name} has not told yet what people do in it.`,
          below: say`The last message came ${clock.ago(lastMessage)}. So far they tell how often it ran and what went wrong, and not what somebody did. Nothing is broken: that has to be set up once.`,
        }
  },
} as const
