const HOUR = 3_600_000
const DAY = 24 * HOUR

/** 400 days: Chrome keeps no cookie for longer. */
const LASTS = 400 * 86_400

/** What a browser remembers of when its person looked. */
type Remembered = {
  /** From when on this visit tells. */
  readonly since: number
  /** When they last looked. */
  readonly last: number
}

/** The two moments in the cookie, or null when they are none, or cannot be true. */
const read = (cookies: string | null, now: number): Remembered | null => {
  const [, since, last] =
    /(?:^|;) ?reflex-looked=(\d{1,15})\.(\d{1,15})(?:;|$)/.exec(cookies ?? '') ?? []
  if (since === undefined || last === undefined) return null

  const looked = { since: Number(since), last: Number(last) }
  return looked.since <= looked.last && looked.last <= now ? looked : null
}

/** Since when a page tells somebody: docs/specs/004-interface-design/agent-native.md, 4. */
export const Looked = {
  since: (cookies: string | null, now: number): number => {
    const looked = read(cookies, now)
    if (looked === null) return now - DAY
    return now - looked.last < HOUR ? looked.since : looked.last
  },

  /** Whether they saw a page that is newer than one that was written at this moment. */
  isAfter: (cookies: string | null, written: number, now: number): boolean =>
    (read(cookies, now)?.last ?? 0) > written,

  /** The `Set-Cookie` that remembers a look. */
  now: (cookies: string | null, now: number, isSecure: boolean): string =>
    `reflex-looked=${Looked.since(cookies, now)}.${now}; Max-Age=${LASTS}; Path=/; HttpOnly; SameSite=Lax${isSecure ? '; Secure' : ''}`,
} as const
