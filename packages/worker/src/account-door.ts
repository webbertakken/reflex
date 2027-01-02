import { Key, Name, type KeyOf, type Refused } from '@reflex/accounts'
import type { CameOf, Wording } from '@reflex/handover'
import { WayInHtml, type Files } from '@reflex/page'
import { sentText, type Noted } from '@reflex/strangers'
import { AccountAct } from './account-act.ts'
import type { AccountChange, AccountsInside } from './accounts-inside.ts'
import { Address } from './address.ts'
import type { Asked, SentBy } from './asked.ts'
import type { Pages } from './pages.ts'
import { nothingChanged, nothingHere, say, tooLong } from './say.ts'
import { SettingUp } from './setting-up.ts'
import type { Maker, SignedIn } from './way-in.ts'

const MOST = 32 * 1024
const MOST_OF_AN_ACT = 4 * 1024

/** Where somebody opens an account of their own. */
export const OPENING = '/_/account'

type Behind = {
  readonly accounts: AccountsInside
  readonly pages: ReturnType<typeof Pages.of>
  readonly keyless: (asked: Asked) => Promise<Response>
  /** What somebody sent, and who they are once all of it is here. */
  readonly sentBy: SentBy
  /** What a page may do. */
  readonly bounds: () => Promise<string>
  readonly files: Files
  readonly now: () => number
  readonly note: (noted: Noted) => void
}

const PART = {
  key: 'keys',
  'replace a leaked key': 'keys',
  'end old keys': 'keys',
  'let in': 'people',
  'expect no more': 'people',
  'take out': 'people',
  listen: 'listener',
  end: 'ending',
  'take back': 'ending',
} as const satisfies Record<AccountAct['does'], CameOf['at']>

const SHOWN = {
  makers:
    'This is the key for agents and releases. Put it where you keep secrets: once you leave this page, nobody can show it again.',
  sites:
    'This is the key for sites. Put it where the site finds it: once you leave this page, nobody can show it again.',
} as const satisfies Record<KeyOf, string>

const SIGNS =
  'With this secret it can tell that a task comes from here. It is shown this once, so give it to whoever listens.'

/** A key is of the account and of nobody in it, for releases need it when somebody leaves. */
const STILL_OPENS =
  'They are out. A key that they saw still opens the account, so replace each key as if it leaked.'

const isIn = (account: string, maker: Maker): boolean =>
  maker.accounts.some(({ name }) => name === account)

const words = (text: string): Wording => [{ is: 'words', text }]

type Changing = {
  readonly change: AccountChange
  /** The secret that comes of it, which nobody can be shown again. */
  readonly shows?: { readonly says: Wording; readonly secret: string }
}

const changeOf = async (account: string, act: AccountAct): Promise<Changing | Refused> => {
  if ('what' in act) {
    const what = Address.read(`/${act.what}`, false)
    return what?.account === account && what.within === null
      ? { change: { does: act.does, project: what.project } }
      : { refused: `it has to be ${account}, or ${account}/ and the name of a project` }
  }
  if ('after' in act) {
    const secret = Key.make(act.of)
    const change = { ...act, digest: await Key.digestOf(secret) }
    const stopped = act.does === 'key' ? '' : ' The old one opens nothing any more.'
    return { change, shows: { says: words(`${SHOWN[act.of]}${stopped}`), secret } }
  }
  if (act.does !== 'listen') return { change: act }
  if (act.address === '') return { change: { does: 'listen', listener: null } }

  const secret = `whsec_${crypto.getRandomValues(new Uint8Array(32)).toBase64()}`
  const change = { does: 'listen', listener: { address: act.address, secret } } as const
  return { change, shows: { says: words(SIGNS), secret } }
}

/** What can be done with an account as a whole: docs/specs/014-accounts/accounts.md. */
export const AccountDoor = {
  of: ({ accounts, pages, keyless, sentBy, bounds, files, now, note }: Behind) => {
    const act = async (account: string, before: Asked): Promise<Response> => {
      const { words: form, ...asked } = await sentBy(before, MOST_OF_AN_ACT)
      if (form === null) return tooLong(MOST_OF_AN_ACT, note)
      const { maker } = asked
      if (maker === null || !isIn(account, maker)) return nothingHere()
      if (maker.by !== 'person') return say(403, 'Only a person who is signed in does this.')

      const reading = AccountAct.read(form)
      if ('refused' in reading) return say(400, reading.refused)

      const at = PART[reading.read.does]
      const what = `somebody changed an account: ${reading.read.does}`
      const who = maker.person.number
      const refuse = ({ refused }: Refused): Promise<Response> => {
        note({ level: 'warn', what, account, who, why: refused })
        return pages.account(account, asked, { at, refused })
      }
      const changing = await changeOf(account, reading.read)
      if ('refused' in changing) return refuse(changing)

      const { change, shows } = changing
      const outcome = await accounts.change(account, change, who, now())
      if ('refused' in outcome) return refuse(outcome)

      const its = 'project' in change &&
        change.project !== null && { project: Address.nameOf(account, change.project) }
      note({ level: 'info', what, account, who, ...its })
      if (shows !== undefined)
        return pages.account(account, asked, {
          at,
          ...shows,
          ...('of' in change && { of: change.of }),
        })
      if (change.does !== 'take out') return say(303, '', { location: `/${account}#${at}` })
      return change.number === who
        ? say(303, '', { location: '/' })
        : pages.account(account, asked, { at, says: words(STILL_OPENS), secret: null })
    }

    return {
      /** Opens an account, or sets what one may use, for whoever runs this Reflex. */
      setUp: async (account: string, request: Request): Promise<Response> => {
        const sent = await sentText(request, MOST)
        if (sent === null) return tooLong(MOST, note)
        const reading = SettingUp.read(sent === '' ? '{}' : sent)
        if ('refused' in reading) return say(400, reading.refused)

        const keys = { makers: Key.make('makers'), sites: Key.make('sites') }
        const digests = {
          makers: await Key.digestOf(keys.makers),
          sites: await Key.digestOf(keys.sites),
        }
        const outcome = await accounts.setUp(account, reading.read, digests, now())
        if ('refused' in outcome) return nothingChanged(outcome)

        const isNew = 'opened' in outcome
        if ('renamed' in outcome) {
          note({ level: 'info', what: 'an account got another name', account })
        } else {
          const what = isNew ? 'an account was opened' : 'what an account may use was set'
          note({ level: 'info', what, account })
        }
        return isNew
          ? say(201, JSON.stringify(keys), { 'content-type': 'application/json' })
          : say(204, '')
      },

      /** Where somebody opens an account by themselves, who may. */
      open: async ({ person }: SignedIn, request: Request, url: URL): Promise<Response> => {
        const page = async (status: number, proposed: string, refused: string | null) =>
          say(
            status,
            WayInHtml.ofOpening(
              { signedInAs: person.name, proposed, host: url.host, refused },
              files,
            ),
            {
              'content-type': 'text/html; charset=utf-8',
              'content-security-policy': await bounds(),
            },
          )
        if (request.method !== 'POST') return page(200, Name.proposedFor(person.name), null)

        const form = await sentText(request, MOST_OF_AN_ACT)
        if (form === null) return tooLong(MOST_OF_AN_ACT, note)
        const name = new URLSearchParams(form).get('name')?.trim() ?? ''
        const outcome = await accounts.openOwn(name, person, now())
        if ('refused' in outcome) return page(409, name, outcome.refused)

        note({
          level: 'info',
          what: 'somebody opened an account',
          account: name,
          who: person.number,
        })
        return say(303, '', { location: `/${name}` })
      },

      /** The page of an account, and what somebody does there. */
      answer: async (account: string, asked: Asked): Promise<Response> => {
        if (asked.maker === null) return keyless(asked)
        if (!isIn(account, asked.maker)) return nothingHere()

        if (asked.request.method === 'GET') return pages.account(account, asked)
        return asked.request.method === 'POST'
          ? act(account, asked)
          : say(405, 'An account is read, and changed by a form.', { allow: 'GET, POST' })
      },
    }
  },
} as const
