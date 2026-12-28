import { Day } from './day.ts'
import { Visitor, type Memory, type VisitorWord } from './visitor.ts'

/** 400 days: Chrome keeps no cookie for longer. */
const LASTS = 400 * 86_400

export type CookieVisit = {
  readonly tells: readonly VisitorWord[]
  /** The value of each `Set-Cookie` header to answer with. */
  readonly setCookies: readonly string[]
}

const written = ({ last, first, since }: Memory): string =>
  `last=${Day.toText(last)}&first=${Day.monthToText(first)}&since=${Day.monthToText(since)}`

/** Null when one of the three dates is none, or when they contradict each other. */
const read = (text: string | undefined): Memory | null => {
  const dates = new URLSearchParams(text)
  const last = Day.fromText(`${dates.get('last')}`)
  const first = Day.fromText(`${dates.get('first')}-01`)
  const since = Day.fromText(`${dates.get('since')}-01`)
  if (last === null || first === null || since === null) return null
  if (first > since || since > last) return null

  return { last, first: Day.month(first), since: Day.month(since) }
}

/** What the cookie named `reflex` holds, among all that a request brings along. */
const datesIn = (cookies: string | null): string | undefined =>
  cookies?.match(/(?:^|;) ?reflex=([^;]*)/)?.[1]

/**
 * Whether this browser is switched off, so that nothing at all may be passed on. The switch of
 * version 0.1.0 left "off" in the place of the dates, and whoever pressed that is still off.
 */
const isOff = (cookies: string | null): boolean =>
  /(?:^|;) ?reflex(?:-off=yes|=off)(?:;|$)/.test(cookies ?? '')

/**
 * The three dates of a visitor, in a cookie that the site's own server sets. The dates never come
 * out of here: whoever calls it gets the words to pass on, and cookies to answer with.
 *
 * The switch has a cookie of its own. A browser takes the cookies of an answer also when its page
 * gave that up, so a late answer to a visit would else write its dates over "off".
 */
export const VisitorCookie = {
  /** For the one address of the site that the cookies are sent to, such as `/reflex`. */
  at: (address: string, { isFramed = false }: { readonly isFramed?: boolean } = {}) => {
    // In the frame of another site a browser sends no strict one, and keeps this one for that site alone.
    const goesTo = isFramed ? 'SameSite=None; Partitioned' : 'SameSite=Strict'
    const setCookie = (name: string, value: string, lasts = LASTS): string =>
      `${name}=${value}; Max-Age=${lasts}; Path=${address}; HttpOnly; Secure; ${goesTo}`

    // A server that passes on one cookie of an answer alone keeps the last, so the switch stands there.
    const noDates = setCookie('reflex', '', 0)
    const off = [noDates, setCookie('reflex-off', 'yes')]

    return {
      isOff,

      /** What a visit tells, by the cookies of its request; nothing when it is switched off. */
      visit: (cookies: string | null, now: Date): CookieVisit => {
        if (isOff(cookies)) return { tells: [], setCookies: off }

        const { tells, remembers } = Visitor.visit(read(datesIn(cookies)), Day.of(now))
        return { tells, setCookies: [setCookie('reflex', written(remembers))] }
      },

      /** What switches a browser off, and takes its dates away. */
      off,

      /** What switches it on again: its next visit is its first. */
      on: [noDates, setCookie('reflex-off', '', 0)],
    }
  },
} as const
