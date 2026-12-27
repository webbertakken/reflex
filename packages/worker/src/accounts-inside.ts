import { Accounts, type AccountSeen, type KeyOf, type Refused } from '@reflex/accounts'
import type { Sql } from '@reflex/ledger'
import { Sessions, type Person } from '@reflex/sign-in'
import type { SettingUp } from './setting-up.ts'

/** Somebody who is signed in, and all that they can reach. */
export type CameIn = { readonly person: Person; readonly accounts: readonly AccountSeen[] }

type SetUp = { readonly opened: true } | { readonly allowed: true } | Refused

/**
 * Who is signed in and who has which accounts, in one database. So a request asks once, and what
 * somebody may reach is never put together from two answers: docs/adr/0013-one-list-says-who-may-see-what.md.
 */
export const AccountsInside = {
  on: (sql: Sql) => {
    const { atHome, openedBy, takes, heard, enlist, ...accounts } = Accounts.on(sql)
    const { passFor, takePass, endBrowserOf, endAllOf, begin, whoHas } = Sessions.on(sql)

    return {
      atHome,
      openedBy,
      takes,
      heard,
      enlist,
      passFor,
      takePass,
      endBrowserOf,
      endAllOf,

      /** Who has this session, or null when it is none. */
      comesIn: async (token: string, now: number): Promise<CameIn | null> => {
        const person = await whoHas(token, now)
        return person && { person, accounts: accounts.seenBy(person.number) }
      },

      /** Lets a browser in for somebody whom an account expects, or who may open one. */
      signIn: async (person: Person, mayOpen: boolean, now: number) => {
        accounts.greet(person, now)
        const isLetIn = mayOpen || accounts.seenBy(person.number).length > 0
        return isLetIn ? begin(person, now) : null
      },

      /** Opens an account with these two keys for whoever runs this Reflex, or sets what one may use. */
      setUp: (
        name: string,
        { people, most }: SettingUp,
        digests: Readonly<Record<KeyOf, string>>,
        now: number,
      ): SetUp => {
        if (people === undefined && most !== undefined && accounts.allow(name, most)) {
          return { allowed: true }
        }
        const outcome = accounts.open(name, { people: people ?? [], by: null }, now)
        if ('refused' in outcome) return outcome

        if (most !== undefined) accounts.allow(name, most)
        accounts.keepKey(name, 'makers', digests.makers, now)
        accounts.keepKey(name, 'sites', digests.sites, now)
        return outcome
      },
    }
  },
} as const

type Answering<Self> = {
  readonly [Method in keyof Self]: Self[Method] extends (...asked: infer Asked) => infer Answer
    ? (...asked: Asked) => Awaited<Answer> | Promise<Awaited<Answer>>
    : never
}

/** The same from elsewhere, where every answer comes later. */
export type AccountsInside = Answering<ReturnType<typeof AccountsInside.on>>
