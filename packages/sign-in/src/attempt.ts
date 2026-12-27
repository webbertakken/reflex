import { Cookie } from './cookie.ts'
import { randomWord } from './random.ts'

const NAME = 'attempt'
const TEN_MINUTES = 600

/** Longer than any address of a page, and far shorter than what a browser keeps in a cookie. */
const LONGEST_ADDRESS = 1000

/** Somebody who is on their way to GitHub and back. */
export type Attempt = {
  /** What GitHub gives back, so that it proves in which browser this began. */
  readonly state: string
  /** What GitHub hears only at the end, so that nobody else can use its answer. */
  readonly verifier: string
  /** The page that they opened first. */
  readonly to: string
}

/** The same address within this Reflex, or its first page when it leads anywhere else. */
const within = (to: string | null, origin: string): string => {
  const url = URL.parse(to ?? '/', origin)
  if (url?.origin !== origin) return '/'
  const address = `${url.pathname}${url.search}`
  // One that begins so would lead to another host, once it is read again.
  return address.startsWith('//') || address.length > LONGEST_ADDRESS ? '/' : address
}

export const Attempt = {
  within,

  begin: (to: string | null, origin: string): Attempt => ({
    state: randomWord(),
    verifier: randomWord(),
    to: within(to, origin),
  }),

  kept: ({ state, verifier, to }: Attempt): string =>
    Cookie.kept(NAME, `${state}.${verifier}.${encodeURIComponent(to)}`, TEN_MINUTES),
  gone: Cookie.kept(NAME, '', 0),

  /** The attempt that began in this browser with this state, or null. */
  read: (cookies: string | null, state: string | null, origin: string): Attempt | null => {
    const [, begun = '', verifier = '', to = ''] =
      /^([\da-f]{64})\.([\da-f]{64})\.([\w%.~!*'()-]+)$/.exec(Cookie.read(cookies, NAME) ?? '') ??
      []
    if (begun === '' || begun !== state) return null
    return { state: begun, verifier, to: within(wordsOf(to), origin) }
  },
} as const

/** What was encoded, or null when a browser sends what never was. */
const wordsOf = (encoded: string): string | null => {
  try {
    return decodeURIComponent(encoded)
  } catch {
    return null
  }
}
