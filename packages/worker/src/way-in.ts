import { Key, type AccountSeen } from '@reflex/accounts'
import { AsksIn } from '@reflex/handover'
import { WayInHtml, type Files } from '@reflex/page'
import { Attempt, GitHub, SessionCookie } from '@reflex/sign-in'
import { sentText, type Noted, type Strangers } from '@reflex/strangers'
import type { AccountsInside, CameIn } from './accounts-inside.ts'
import { Address } from './address.ts'
import type { Remembered } from './remembered.ts'
import { say, wantsHtml } from './say.ts'

/** All that somebody may reach here. */
type Reaching = { readonly accounts: readonly AccountSeen[] }
export type SignedIn = CameIn & { readonly by: 'person'; readonly token: string }

/** Who may read and decide here: whoever is at this machine, a program with a key, or a person. */
export type Maker = (Reaching & { readonly by: 'home' | 'key' }) | SignedIn

/** Whoever asks: a site has a key as well, which is no key of its makers. */
export type WhoAsks = { readonly maker: Maker | null; readonly site: AccountSeen | null }

/** All that signing in takes: docs/specs/013-signing-in/signing-in.md. */
export type SignIn = {
  /** Whether everybody may open an account, so that a page can say so. */
  readonly isForEverybody: boolean
  /** Whether somebody with this number at GitHub may open an account. */
  readonly mayOpen: (number: number) => boolean
  readonly github: ReturnType<typeof GitHub.as>
}

type Behind = {
  readonly atHome: boolean
  /** Null where nobody can sign in, and only keys open anything. */
  readonly signIn: SignIn | null
  readonly accounts: AccountsInside
  /** What the account is called and was, that a key opens which came with a message. */
  readonly keys: Remembered<readonly string[]>
  readonly guessers: Strangers
  /** What a page may do. */
  readonly bounds: () => Promise<string>
  readonly files: Files
  readonly now: () => number
  readonly note: (noted: Noted) => void
}

const BACK = '/_/signed-in'
const LET_IN = '/_/let-in'
const MOST_OF_A_CHOICE = 1024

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

/** A browser sends its cookie along with whatever any page asks for, and names the origin of that page. */
const isAskedHere = ({ method, headers }: Request, { origin }: URL): boolean =>
  method === 'GET' || headers.get('origin') === origin

/** One field of a form, or nothing when it is not there, or too much was sent. */
const fieldOf = async (request: Request, name: string): Promise<string> =>
  new URLSearchParams((await sentText(request, MOST_OF_A_CHOICE)) ?? '').get(name) ?? ''

const signInAt = (to: string, isOther = false): string =>
  `/_/sign-in?${new URLSearchParams({ to, ...(isOther && { other: 'yes' }) })}`

const begin = async (
  { github }: SignIn,
  { origin, searchParams }: URL,
  maker: Maker | null,
): Promise<Response> => {
  const attempt = Attempt.begin(searchParams.get('to'), origin)
  const isOther = searchParams.has('other')
  if (maker?.by === 'person' && !isOther) return say(303, '', { location: attempt.to })

  const location = await github.addressFor(attempt, { back: `${origin}${BACK}`, isOther })
  return say(303, '', { location, 'set-cookie': Attempt.kept(attempt) })
}

const WHAT_IT_IS =
  'Reflex shows what goes wrong in the sites, apps and tools that you make, and how they are used. Your own agent repairs it. Reflex costs nothing.'

/** How somebody gets in: docs/specs/013-signing-in/signing-in.md. */
export const WayIn = {
  of: ({ atHome, signIn, accounts, keys, guessers, bounds, files, now, note }: Behind) => {
    const page = async (
      status: number,
      words: string,
      headers: Record<string, string> = {},
    ): Promise<Response> =>
      say(status, words, {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': await bounds(),
        vary: 'accept',
        ...headers,
      })

    /** For whoever comes to the address itself, and may not know what this is. */
    const greet = ({ isForEverybody }: SignIn): Promise<Response> => {
      const button = 'Sign in with GitHub'
      const begins = isForEverybody ? ' Whoever signs in can begin at once.' : ''
      const why = { says: 'Sign in to Reflex.', below: `${WHAT_IT_IS}${begins}` }
      const at = { button, to: signInAt('/'), isFramed: false, isFirst: true }
      return page(401, WayInHtml.ofSignIn({ ...why, ...at }, files))
    }

    /** Asks somebody to sign in, and says why. */
    const ask = (
      status: number,
      why: {
        readonly says: string
        readonly below: string
        readonly backAt?: string
        readonly isFirst?: boolean
      },
      to: string,
      button = 'Sign in with GitHub',
      isFramed = false,
    ): Promise<Response> =>
      page(status, WayInHtml.ofSignIn({ ...why, button, to, isFramed }, files))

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

    const cameInBy = async (request: Request, url: URL): Promise<SignedIn | null> => {
      const token = SessionCookie.read(request.headers.get('cookie'))
      if (signIn === null || token === null || !isAskedHere(request, url)) return null

      const digest = await Key.digestOf(token)
      const cameIn = await unlessSpent(digest, async () => accounts.comesIn(token, now()))
      if (cameIn === null) return null
      const isIn = cameIn.accounts.length > 0 || signIn.mayOpen(cameIn.person.number)
      return isIn ? { by: 'person', token, ...cameIn } : null
    }

    /** Who asks: one of its makers, or a site of theirs. */
    const whoAsks = async (request: Request, url: URL): Promise<WhoAsks> => {
      if (atHome) {
        return { maker: { by: 'home', accounts: [await accounts.atHome(now())] }, site: null }
      }
      const key = keyIn(request)
      if (key === null) return { maker: await cameInBy(request, url), site: null }

      const project = Address.read(url.pathname, false)?.project ?? null
      const opened = await openedBy(key, project)
      if (opened === null) return { maker: null, site: null }
      return opened.by === 'makers'
        ? { maker: { by: 'key', accounts: [opened.account] }, site: null }
        : { maker: null, site: opened.account }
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

    /** What whoever is not let in reads. */
    const refuse = async (request: Request, { host, pathname, search }: URL): Promise<Response> => {
      if (request.method === 'GET' && wantsHtml(request)) {
        if (signIn === null) return page(401, WayInHtml.ofNobody(files))

        const says = 'Sign in to read this.'
        const below =
          'It opens for whom its makers let in. If they did not let you in yet, the next page says whom to ask.'
        const isFramed = request.headers.get('sec-fetch-dest') === 'iframe'
        if (pathname === '/' && !isFramed) return greet(signIn)
        const to = isFramed ? LET_IN : `${pathname}${search}`
        const back = !isFramed && { backAt: `${host}${to}`, isFirst: true }
        return ask(401, { says, below, ...back }, signInAt(to), 'Sign in with GitHub', isFramed)
      }
      if (signIn !== null && request.headers.has('origin')) {
        return say(401, 'You are signed out. Load this page again to sign in.')
      }
      note({ level: 'warn', what: 'the key was wrong, or there was none' })
      return say(401, 'This takes the key of its makers.', { 'www-authenticate': 'Bearer' })
    }

    const comeBack = async (
      { github, mayOpen }: SignIn,
      attempt: Attempt | null,
      maker: Maker | null,
      { origin, searchParams }: URL,
    ): Promise<Response> => {
      if (attempt === null) {
        const says = 'That took too long, or began elsewhere.'
        const below = 'Signing in ends within ten minutes, in the browser in which it began.'
        return ask(400, { says, below }, signInAt('/'))
      }
      const again = signInAt(attempt.to)
      const code = searchParams.get('code')
      const refusal = GitHub.refusalIn(searchParams.get('error'))
      if (code === null && refusal === null) {
        const below = 'GitHub did not say who you are, for that was not allowed there.'
        return ask(403, { says: 'You are not signed in.', below }, again)
      }

      const who =
        code === null
          ? { refused: String(refusal) }
          : await github.whoIs(code, attempt.verifier, `${origin}${BACK}`)
      if ('refused' in who) {
        note({ level: 'error', what: 'GitHub did not say who somebody is', why: who.refused })
        const below = 'GitHub did not say who you are. That is written down here.'
        return ask(502, { says: 'You are not signed in.', below }, again)
      }

      const { number, name } = who.read
      const begun = await accounts.signIn(who.read, mayOpen(number), now())
      if (begun === null) {
        note({ level: 'warn', what: 'somebody signed in whom nobody named' })
        const stranger = {
          name,
          number,
          asks: AsksIn.by({ origin, path: attempt.to, reader: { name, number } }),
          account: AsksIn.accountIn(attempt.to),
          again,
          other: signInAt(attempt.to, true),
        }
        return page(403, WayInHtml.ofStranger(stranger, files))
      }

      // Its cookie is about to go, and its frames are not to outlive it.
      if (maker?.by === 'person') await accounts.endBrowserOf(maker.token)
      note({ level: 'info', what: 'somebody signed in', who: number })
      return say(303, '', {
        location: attempt.to,
        'set-cookie': SessionCookie.kept(begun.token, begun.seconds),
      })
    }

    const signOut = async (
      { person: { name, number }, token }: SignedIn,
      request: Request,
    ): Promise<Response> => {
      if (request.method === 'GET') return page(200, WayInHtml.ofSignOut(name, files))

      const isEverywhere = (await fieldOf(request, 'where')) === 'everywhere'
      if (isEverywhere) await accounts.endAllOf(number)
      else await accounts.endBrowserOf(token)
      note({ level: 'info', what: 'somebody signed out', who: number })
      const answer = say(303, '', { location: '/' })
      for (const cookie of SessionCookie.gone) answer.headers.append('set-cookie', cookie)
      return answer
    }

    /** Gives a window what lets the frame in that opened it. */
    const givePass = async ({ token }: SignedIn, request: Request, url: URL): Promise<Response> => {
      const pass = await accounts.passFor(token, now())
      return pass === null ? refuse(request, url) : page(200, WayInHtml.ofPass(pass, files))
    }

    /** Lets a frame in that shows a pass, which works once. */
    const takePass = async (request: Request): Promise<Response> => {
      const taken = await accounts.takePass(await fieldOf(request, 'pass'), now())
      if (taken === null) {
        note({ level: 'warn', what: 'a frame showed a pass that is no good' })
        return say(401, 'This pass is no good.')
      }
      const { person, token, seconds } = taken
      note({ level: 'info', what: 'somebody signed in, in a frame', who: person.number })
      return say(204, '', { 'set-cookie': SessionCookie.keptInFrame(token, seconds) })
    }

    return {
      whoAsks,

      isOf,
      refuse,

      /** Answers what belongs to signing in, and nothing else. */
      answer: async (request: Request, url: URL, maker: Maker | null): Promise<Response | null> => {
        if (signIn === null) return null
        const { pathname } = url
        if (pathname === '/_/sign-out' && ['GET', 'POST'].includes(request.method)) {
          if (maker?.by === 'person') return signOut(maker, request)
          return say(303, '', { location: '/' })
        }
        if (pathname === LET_IN && request.method === 'POST' && isAskedHere(request, url)) {
          return takePass(request)
        }
        if (request.method !== 'GET') return null
        if (pathname === LET_IN) {
          return maker?.by === 'person' ? givePass(maker, request, url) : refuse(request, url)
        }
        if (pathname === '/_/sign-in') return begin(signIn, url, maker)
        if (pathname !== BACK) return null

        const [cookies, state] = [request.headers.get('cookie'), url.searchParams.get('state')]
        const attempt = Attempt.read(cookies, state, url.origin)
        const answer = await comeBack(signIn, attempt, maker, url)
        answer.headers.append('set-cookie', Attempt.gone)
        return answer
      },
    }
  },
} as const
