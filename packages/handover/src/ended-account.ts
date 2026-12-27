import type { AccountWhole } from '@reflex/accounts'
import type { Clock } from './clock.ts'
import { say, type Wording } from './wording.ts'

/** An account that somebody ended, for as long as it can be taken back. */
export type EndedAccount = {
  readonly account: string
  readonly says: Wording
  readonly below: Wording
}

/** All that is said of what was ended: docs/specs/014-accounts/accounts.md, "When it ends". */
export const EndedAccount = {
  of: ({ name: account }: AccountWhole, gone: number, clock: Clock): EndedAccount => ({
    account,
    says: say`${account} was ended.`,
    below: say`It takes no message any more, and is gone for good ${clock.toCome(gone)}. Until then whoever is in it can take it back, with all that is in it.`,
  }),
} as const
