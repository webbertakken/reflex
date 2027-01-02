import { Key } from '@reflex/accounts'
import type { Strangers } from '@reflex/strangers'
import type { AccountsInside } from './accounts-inside.ts'
import type { Remembered } from './remembered.ts'

const digestOf = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))

/** Whether two texts are the same. How long it takes tells nothing about either. */
const isSame = async (one: string, other: string): Promise<boolean> => {
  const [first, second] = await Promise.all([digestOf(one), digestOf(other)])
  return first.every((byte, at) => byte === second[at])
}

/** The key that a program shows. */
export const keyIn = ({ headers }: Request): string | null =>
  /^Bearer (.+)$/.exec(headers.get('authorization') ?? '')?.[1] ?? null

/** Whether a program shows this key. */
export const shows = async (request: Request, key: string | null): Promise<boolean> =>
  key !== null && (await isSame(keyIn(request) ?? '', key))

/** Cloudflare writes the IP address down, and so does a proxy before any other `workerd`. */
export const addressOf = ({ headers }: Request): string => headers.get('cf-connecting-ip') ?? ''

type Behind = {
  readonly accounts: AccountsInside
  /** What the account is called and was, that a key opens which came with a message. */
  readonly keys: Remembered<readonly string[]>
  readonly guessers: Strangers
  readonly now: () => number
}

/** What the keys open that are shown. */
export type KeysShown = ReturnType<typeof KeysShown.of>

export const KeysShown = {
  of: ({ accounts, keys, guessers, now }: Behind) => {
    /**
     * Finds what a key or a session opens, unless that one opened nothing too often already. Each counts
     * by itself and never by where it came from, or a stranger could shut out all who share an address.
     */
    const unlessSpent = async <Found>(
      digest: string,
      find: () => Promise<Found | null>,
    ): Promise<Found | null> => {
      if (guessers.isSpent(digest)) return null

      const found = await find()
      if (found === null) guessers.waitOf(digest)
      return found
    }

    const openedBy = async (key: string, project: string | null) => {
      const digest = await Key.digestOf(key)
      return unlessSpent(digest, async () => accounts.openedBy(digest, now(), project))
    }

    /**
     * Whether a message comes with a key of the account that it goes to. That is remembered for a
     * minute for each project, for it only says how many of them are taken, and where a key is used.
     */
    const isOf = async (account: string, project: string, request: Request): Promise<boolean> => {
      const key = keyIn(request)
      if (key === null) return false

      const opens = await keys.recall(`${await Key.digestOf(key)} ${project}`, async () => {
        const opened = await openedBy(key, project)
        return opened && [opened.account.name, ...opened.account.formerly]
      })
      return opens?.includes(account) ?? false
    }

    return { unlessSpent, openedBy, isOf }
  },
} as const
