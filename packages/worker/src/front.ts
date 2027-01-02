/** Software that hands the pages on, from a path of its own: docs/specs/004-interface-design/embedded.md, "Behind another server". */
export type Front = {
  readonly origin: string
  /** The path under which they stand there, without a slash at its end. */
  readonly under: string
}

const PATH = /^(?:\/[\w.~-]+)+$/
const HOST = /^(?:[a-z\d.-]+|\[[\da-f:.]+\])(?::\d+)?$/i
export const Front = {
  /**
   * Who hands this on, or null when nobody says so with a key. A page of a stranger cannot say it, for
   * a browser asks first before it sends headers like these, and Reflex never says yes.
   */
  of: ({ headers }: Request): Front | null => {
    const [under, host] = [headers.get('x-forwarded-prefix'), headers.get('x-forwarded-host')]
    const scheme = headers.get('x-forwarded-proto') ?? 'https'
    if (!headers.has('authorization') || under === null || host === null) return null
    const isWell = PATH.test(under) && HOST.test(host) && ['http', 'https'].includes(scheme)
    return isWell ? { origin: `${scheme}://${host.toLowerCase()}`, under } : null
  },

  /** The request as if somebody had asked Reflex itself. */
  entering: (request: Request, { origin, under }: Front): Request => {
    const headers = new Headers(request.headers)
    const own = new URL(request.url).origin
    if (headers.get('origin') === origin) headers.set('origin', own)
    const from = headers.get('referer') ?? ''
    if (from.startsWith(`${origin}${under}/`)) {
      headers.set('referer', `${own}${from.slice(origin.length + under.length)}`)
    }
    return new Request(request, { headers })
  },
} as const
