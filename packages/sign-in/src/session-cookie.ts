import { Cookie } from './cookie.ts'

const NAME = 'session'

/** What a browser shows that is signed in: docs/specs/013-signing-in/signing-in.md, "A session". */
export const SessionCookie = {
  kept: (token: string, seconds: number): string => Cookie.kept(NAME, token, seconds),
  gone: Cookie.kept(NAME, '', 0),

  /** The token in it, or null when there is none that Reflex could have made. */
  read: (cookies: string | null): string | null => {
    const token = Cookie.read(cookies, NAME)
    return token !== null && /^[\da-f]{64}$/.test(token) ? token : null
  },
} as const
