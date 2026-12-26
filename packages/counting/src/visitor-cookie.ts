import { Day } from './day.ts'
import { Visitor, type Memory, type VisitorWord } from './visitor.ts'

/** 400 days: Chrome keeps no cookie for longer. */
const LASTS = 400 * 86_400

const OFF = 'off'

export type CookieVisit = {
  readonly tells: readonly VisitorWord[]
  /** The value of the `Set-Cookie` header to answer with. */
  readonly setCookie: string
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
const valueIn = (cookies: string | null): string | undefined =>
  cookies?.match(/(?:^|;) ?reflex=([^;]*)/)?.[1]

/**
 * The three dates of a visitor, in a cookie that the site's own server sets. The dates never come
 * out of here: whoever calls it gets the words to pass on, and a cookie to answer with.
 */
export const VisitorCookie = {
  /** For the one address of the site that the cookie is sent to, such as `/reflex`. */
  at: (address: string) => {
    const setCookie = (value: string, lasts = LASTS): string =>
      `reflex=${value}; Max-Age=${lasts}; Path=${address}; HttpOnly; Secure; SameSite=Strict`

    const off = setCookie(OFF)

    /** Whether this browser is switched off, so that nothing at all may be passed on. */
    const isOff = (cookies: string | null): boolean => valueIn(cookies) === OFF

    return {
      isOff,

      /** What a visit tells, by the cookies of its request; nothing when it is switched off. */
      visit: (cookies: string | null, now: Date): CookieVisit => {
        if (isOff(cookies)) return { tells: [], setCookie: off }

        const { tells, remembers } = Visitor.visit(read(valueIn(cookies)), Day.of(now))
        return { tells, setCookie: setCookie(written(remembers)) }
      },

      /** The `Set-Cookie` that switches a browser off, and takes its dates away. */
      off,

      /** The one that switches it on again: its next visit is its first. */
      on: setCookie('', 0),
    }
  },
} as const
