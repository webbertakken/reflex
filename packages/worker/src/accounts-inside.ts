import {
  Accounts,
  type AccountSeen,
  type AccountWhole,
  type KeyOf,
  type Refused,
} from '@reflex/accounts'
import type { Sql } from '@reflex/ledger'
import { Sessions, type Person } from '@reflex/sign-in'
import type { Noted } from '@reflex/strangers'
import type { SettingUp } from './setting-up.ts'
import { whyOf } from './why-of.ts'

const HOUR = 3_600_000

/** Somebody who is signed in, and all that they can reach. */
export type CameIn = {
  readonly person: Person
  readonly accounts: readonly AccountSeen[]
  /** Whether they opened an account by themselves, for each opens one. */
  readonly hasOpened: boolean
}

/** What somebody does with their account, once its secrets are made. */
export type AccountChange =
  /** After the last one that they saw, by its moment, or 0 when there was none. */
  | {
      readonly does: 'key' | 'replace a leaked key'
      readonly of: KeyOf
      readonly digest: string
      readonly after: number
    }
  | { readonly does: 'end old keys'; readonly of: KeyOf }
  | { readonly does: 'let in'; readonly name: string }
  | { readonly does: 'expect no more'; readonly name: string }
  | { readonly does: 'take out'; readonly number: number }
  | {
      readonly does: 'listen'
      readonly listener: { readonly address: string; readonly secret: string } | null
    }
  /** Of a project, or of the whole account without the name of one. */
  | { readonly does: 'end' | 'take back'; readonly project: string | null }

const DONE = { done: true } as const

const orDone = (outcome: object | Refused): typeof DONE | Refused =>
  'refused' in outcome ? outcome : DONE

type SetUp =
  | { readonly opened: true }
  | { readonly renamed: true }
  | { readonly allowed: true }
  | Refused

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
        return (
          person && {
            person,
            accounts: accounts.seenBy(person.number),
            hasOpened: accounts.hasOpened(person, now),
          }
        )
      },

      /** Lets a browser in for somebody whom an account expects, or who may open one. */
      signIn: async (person: Person, mayOpen: boolean, now: number) => {
        accounts.greet(person, now)
        const isLetIn = mayOpen || accounts.seenBy(person.number).length > 0
        return isLetIn ? begin(person, now) : null
      },

      /** All that stands in an account, for whoever is in it. */
      whole: (name: string, now: number): AccountWhole => accounts.whole(name, now),

      /** Opens an account for somebody by themselves. */
      openOwn: (name: string, person: Person, now: number): { readonly opened: true } | Refused =>
        accounts.hasOpened(person, now)
          ? { refused: 'you have opened one already, or three within 30 days' }
          : accounts.open(name, { people: [person], by: person }, now),

      /** Does what somebody asked who is in it, by their number at GitHub. */
      change: (
        name: string,
        change: AccountChange,
        who: number,
        now: number,
      ): { readonly done: true } | Refused => {
        if (!accounts.seenBy(who).some((one) => one.name === name)) {
          return { refused: 'you are not in it any more' }
        }
        const isBack = change.does === 'take back' && change.project === null
        const whole = accounts.whole(name, now)
        if (whole.gone !== null && !isBack) {
          return { refused: `${name} was ended, and can only be taken back` }
        }
        switch (change.does) {
          case 'end':
            return orDone(accounts.end(name, change.project, now))
          case 'take back':
            return orDone(accounts.takeBack(name, change.project, now))
          case 'key':
          case 'replace a leaked key': {
            const { of, digest, after } = change
            const hasLeaked = change.does === 'replace a leaked key'
            return orDone(accounts.keepKey(name, of, digest, now, { after, hasLeaked }))
          }
          case 'let in':
            return orDone(accounts.letIn(name, change.name, now))
          case 'take out':
            return orDone(accounts.takeOut(name, change.number))
          case 'end old keys':
            accounts.endOldKeys(name, change.of)
            return DONE
          case 'expect no more':
            accounts.forgetExpected(name, change.name)
            return DONE
          default:
            if (change.listener !== null && change.listener.address === whole.listener) {
              return { refused: 'it hears of each new task already' }
            }
            accounts.listen(name, change.listener)
            return DONE
        }
      },

      /**
       * Empties all that cannot be taken back any more, and says when to look again. What fails is
       * tried again, for its name stays taken until it is gone.
       */
      clear: async (
        empty: (object: string) => Promise<void>,
        now: number,
        note: (noted: Noted) => void,
      ): Promise<number | null> => {
        let hasFailed = false
        for (const { account, project, object } of accounts.toGo(now)) {
          const its = `${account}/${project}`
          try {
            await empty(object)
            accounts.forget(object)
            note({ level: 'info', what: 'a project that was ended is gone', project: its })
          } catch (error) {
            hasFailed = true
            const why = whyOf(error)
            note({
              level: 'error',
              what: 'a project that was ended is not gone',
              project: its,
              why,
            })
          }
        }
        for (const account of accounts.forgetEnded(now)) {
          note({ level: 'info', what: 'an account that was ended is gone', account })
        }
        return hasFailed ? now + HOUR : accounts.nextToGo()
      },

      nextToGo: accounts.nextToGo,

      hasFarAway: (): boolean => accounts.fromBefore().length > 0,

      /**
       * Has every project moved that was there before the accounts, to an object near to this one. It
       * says when that has to be tried again, or null when all of them are near.
       */
      bringNear: async (
        move: (object: string) => Promise<string>,
        now: number,
        note: (noted: Noted) => void,
      ): Promise<number | null> => {
        for (const object of accounts.fromBefore()) {
          try {
            accounts.isMoved(object, await move(object))
            note({ level: 'info', what: 'a project was moved near', project: object })
          } catch (error) {
            const what = 'a project was not moved near'
            note({ level: 'error', what, project: object, why: whyOf(error) })
          }
        }
        return accounts.fromBefore().length > 0 ? now + HOUR : null
      },

      /** Opens an account with these two keys for whoever runs this Reflex, or sets what one may use. */
      setUp: (
        name: string,
        { people, most, name: another }: SettingUp,
        digests: Readonly<Record<KeyOf, string>>,
        now: number,
      ): SetUp => {
        if (another !== undefined) {
          return people === undefined && most === undefined
            ? accounts.rename(name, another)
            : { refused: 'another name is given by itself' }
        }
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

/** The same from elsewhere, where every answer comes later. Only its own alarm clears anything. */
export type AccountsInside = Answering<
  Omit<ReturnType<typeof AccountsInside.on>, 'clear' | 'nextToGo' | 'hasFarAway' | 'bringNear'>
>
