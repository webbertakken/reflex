import { Cookie } from './cookie.ts'

const NAME = 'session'

/** One of a frame, which a browser keeps for the software around that alone. */
const FRAMED = 'framed'
const WITHIN_A_FRAME = 'SameSite=None; Partitioned'

/** What a browser shows that is signed in: docs/specs/013-signing-in/signing-in.md, "A session". */
export const SessionCookie = {
  kept: (token: string, seconds: number): string => Cookie.kept(NAME, token, seconds),
  keptInFrame: (token: string, seconds: number): string =>
    Cookie.kept(FRAMED, token, seconds, WITHIN_A_FRAME),
  gone: [Cookie.kept(NAME, '', 0), Cookie.kept(FRAMED, '', 0, WITHIN_A_FRAME)],

  /** The token in it, or null when there is none that Reflex could have made. */
  read: (cookies: string | null): string | null => {
    const token = Cookie.read(cookies, NAME) ?? Cookie.read(cookies, FRAMED)
    return token !== null && /^[\da-f]{64}$/.test(token) ? token : null
  },
} as const
