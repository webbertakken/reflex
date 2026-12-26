import { Visitor, type Memory, type VisitorWord } from './visitor.ts'

const DAY_IN_MS = 86_400_000

/** 400 days: Chrome keeps no cookie for longer. */
const LASTS = 400 * 86_400

const OFF = 'off'

export type CookieVisit = {
  readonly tells: readonly VisitorWord[]
  /** The value of the `Set-Cookie` header to answer with. */
  readonly setCookie: string
}

const isoDate = (moment: number): string => new Date(moment).toISOString()

const written = ({ last, first, since }: Memory): string => {
  const month = (number: number) => isoDate(Date.UTC(Math.floor(number / 12), number % 12))
  return [
    `last=${isoDate(last * DAY_IN_MS).slice(0, 10)}`,
    `first=${month(first).slice(0, 7)}`,
    `since=${month(since).slice(0, 7)}`,
  ].join('&')
}

/** Dates that are none, or that contradict each other, cannot be read. */
const read = (text: string): Memory | null => {
  const dates = new URLSearchParams(text)
  const day = (name: keyof Memory) => Date.parse(dates.get(name) ?? '') / DAY_IN_MS
  const month = (name: keyof Memory) => Visitor.period.Month(day(name))
  const memory = { last: day('last'), first: month('first'), since: month('since') }
  const inOrder = memory.first <= memory.since && memory.since <= month('last')

  // `Date.parse` takes 30 February for 2 March, so only what comes out as it went in was a date.
  return inOrder && written(memory) === text ? memory : null
}

/** What the cookie named `reflex` holds, among all that a request brings along. */
const valueIn = (cookies: string | null): string =>
  /(?:^|;) ?reflex=([^;]*)/.exec(cookies ?? '')?.[1] ?? ''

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

        const today = Math.floor(now.getTime() / DAY_IN_MS)
        const { tells, remembers } = Visitor.visit(read(valueIn(cookies)), today)
        return { tells, setCookie: setCookie(written(remembers)) }
      },

      /** The `Set-Cookie` that switches a browser off, and takes its dates away. */
      off,

      /** The one that switches it on again: its next visit is its first. */
      on: setCookie('', 0),
    }
  },
} as const
