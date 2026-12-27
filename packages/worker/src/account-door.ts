import { Key } from '@reflex/accounts'
import { sentText, type Noted } from '@reflex/strangers'
import type { AccountsInside } from './accounts-inside.ts'
import { nothingChanged, say, tooLong } from './say.ts'
import { SettingUp } from './setting-up.ts'

const MOST = 32 * 1024

type Behind = {
  readonly accounts: AccountsInside
  readonly now: () => number
  readonly note: (noted: Noted) => void
}

/** What can be done with an account as a whole: docs/specs/014-accounts/accounts.md. */
export const AccountDoor = {
  of: ({ accounts, now, note }: Behind) => ({
    /** Opens an account, or sets what one may use, for whoever runs this Reflex. */
    setUp: async (account: string, request: Request): Promise<Response> => {
      const words = await sentText(request, MOST)
      if (words === null) return tooLong(MOST, note)
      const reading = SettingUp.read(words === '' ? '{}' : words)
      if ('refused' in reading) return say(400, reading.refused)

      const keys = { makers: Key.make('makers'), sites: Key.make('sites') }
      const digests = {
        makers: await Key.digestOf(keys.makers),
        sites: await Key.digestOf(keys.sites),
      }
      const outcome = await accounts.setUp(account, reading.read, digests, now())
      if ('refused' in outcome) return nothingChanged(outcome)

      const isNew = 'opened' in outcome
      const what = isNew ? 'an account was opened' : 'what an account may use was set'
      note({ level: 'info', what, account })
      return isNew
        ? say(201, JSON.stringify(keys), { 'content-type': 'application/json' })
        : say(204, '')
    },
  }),
} as const
