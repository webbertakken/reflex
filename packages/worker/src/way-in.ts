import { WayInHtml, type Files } from '@reflex/page'
import { Attempt, GitHub, SessionCookie, type Account, type Sessions } from '@reflex/sign-in'
import { sentText, type Noted, type Strangers } from '@reflex/strangers'
import { say, wantsHtml } from './say.ts'

/** Who may read and decide here: whoever is at this machine, a program with the key, or a person. */
type Person = { readonly by: 'person'; readonly account: Account; readonly token: string }
export type Maker = { readonly by: 'home' | 'key' } | Person

/** All that signing in takes: docs/specs/013-signing-in/signing-in.md. */
export type SignIn = {
  /** The numbers at GitHub of everybody who is let in. */
  readonly people: ReadonlySet<number>
  readonly github: ReturnType<typeof GitHub.as>
  readonly sessions: ReturnType<typeof Sessions.on>
}

type Behind = {
  readonly atHome: boolean
  readonly key: string | null
  /** Null where nobody can sign in, and only the key opens anything. */
  readonly signIn: SignIn | null
  readonly guessers: Strangers
  /** What a page may do. */
  readonly bounds: Promise<string>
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

/** Whether a program shows this key. */
export const shows = async ({ headers }: Request, key: string | null): Promise<boolean> =>
  key !== null && (await isSame(headers.get('authorization') ?? '', `Bearer ${key}`))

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

/** How somebody gets in: docs/specs/013-signing-in/signing-in.md. */
export const WayIn = {
  of: ({ atHome, key, signIn, guessers, bounds, files, now, note }: Behind) => {
    const page = async (
      status: number,
      words: string,
      headers: Record<string, string> = {},
    ): Promise<Response> =>
      say(status, words, {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': await bounds,
        vary: 'accept',
        ...headers,
      })

    /** Asks somebody to sign in, and says why. */
    const ask = (
      status: number,
      why: { readonly says: string; readonly below: string },
      to: string,
      button = 'Sign in with GitHub',
      isFramed = false,
    ): Promise<Response> =>
      page(status, WayInHtml.ofSignIn({ ...why, button, to, isFramed }, files))

    const makerOf = async (request: Request, url: URL): Promise<Maker | null> => {
      if (atHome) return { by: 'home' }
      if (await shows(request, key)) return { by: 'key' }

      const token = SessionCookie.read(request.headers.get('cookie'))
      if (signIn === null || token === null || !isAskedHere(request, url)) return null
      // Whoever makes sessions up soon asks nothing of what keeps them.
      const address = addressOf(request)
      if (guessers.isSpent(address)) return null

      const account = await signIn.sessions.whoHas(token, now())
      if (account !== null && signIn.people.has(account.number)) {
        return { by: 'person', account, token }
      }
      guessers.waitOf(address)
      return null
    }

    /** What whoever is not let in reads. */
    const refuse = async (request: Request, { pathname, search }: URL): Promise<Response> => {
      if (signIn !== null && request.method === 'GET' && wantsHtml(request)) {
        const says = 'Sign in to read this.'
        const below = 'This Reflex is open to the people whom its makers let in.'
        const isFramed = request.headers.get('sec-fetch-dest') === 'iframe'
        const to = isFramed ? LET_IN : `${pathname}${search}`
        return ask(401, { says, below }, signInAt(to), 'Sign in with GitHub', isFramed)
      }
      if (signIn !== null && request.headers.has('origin')) {
        return say(401, 'You are signed out. Load this page again to sign in.')
      }
      note({ level: 'warn', what: 'the key was wrong, or there was none' })
      return say(401, 'This takes the key of its makers.', { 'www-authenticate': 'Bearer' })
    }

    const comeBack = async (
      { github, people, sessions }: SignIn,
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
      if (!people.has(number)) {
        note({ level: 'warn', what: 'somebody signed in whom nobody named' })
        const says = `Nobody has let ${name} in here yet.`
        const below = `Whoever runs this Reflex can do that, with your number at GitHub: ${number}.`
        const other = signInAt(attempt.to, true)
        return ask(403, { says, below }, other, 'Sign in with another account')
      }

      // Its cookie is about to go, and its frames are not to outlive it.
      if (maker?.by === 'person') await sessions.endBrowserOf(maker.token)
      const { token, seconds } = await sessions.begin(who.read, now())
      note({ level: 'info', what: 'somebody signed in', who: number })
      return say(303, '', {
        location: attempt.to,
        'set-cookie': SessionCookie.kept(token, seconds),
      })
    }

    const signOut = async (
      { sessions }: SignIn,
      { account: { name, number }, token }: Person,
      request: Request,
    ): Promise<Response> => {
      if (request.method === 'GET') return page(200, WayInHtml.ofSignOut(name, files))

      const isEverywhere = (await fieldOf(request, 'where')) === 'everywhere'
      if (isEverywhere) await sessions.endAllOf(number)
      else await sessions.endBrowserOf(token)
      note({ level: 'info', what: 'somebody signed out', who: number })
      const answer = say(303, '', { location: '/' })
      for (const cookie of SessionCookie.gone) answer.headers.append('set-cookie', cookie)
      return answer
    }

    /** Gives a window what lets the frame in that opened it. */
    const givePass = async (
      { sessions }: SignIn,
      { token }: Person,
      request: Request,
      url: URL,
    ): Promise<Response> => {
      const pass = await sessions.passFor(token, now())
      return pass === null ? refuse(request, url) : page(200, WayInHtml.ofPass(pass, files))
    }

    /** Lets a frame in that shows a pass, which works once. */
    const takePass = async ({ people, sessions }: SignIn, request: Request): Promise<Response> => {
      const taken = await sessions.takePass(await fieldOf(request, 'pass'), now())
      if (taken === null || !people.has(taken.account.number)) {
        note({ level: 'warn', what: 'a frame showed a pass that is no good' })
        return say(401, 'This pass is no good.')
      }
      const { account, token, seconds } = taken
      note({ level: 'info', what: 'somebody signed in, in a frame', who: account.number })
      return say(204, '', { 'set-cookie': SessionCookie.keptInFrame(token, seconds) })
    }

    return {
      makerOf,
      refuse,

      /** Answers what belongs to signing in, and nothing else. */
      answer: async (request: Request, url: URL, maker: Maker | null): Promise<Response | null> => {
        if (signIn === null) return null
        const { pathname } = url
        if (pathname === '/_/sign-out' && ['GET', 'POST'].includes(request.method)) {
          if (maker?.by === 'person') return signOut(signIn, maker, request)
          return say(303, '', { location: '/' })
        }
        if (pathname === LET_IN && request.method === 'POST' && isAskedHere(request, url)) {
          return takePass(signIn, request)
        }
        if (request.method !== 'GET') return null
        if (pathname === LET_IN) {
          return maker?.by === 'person'
            ? givePass(signIn, maker, request, url)
            : refuse(request, url)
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
