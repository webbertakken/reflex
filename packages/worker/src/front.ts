import { FetchedAhead } from '@reflex/page'
import { boundsOf } from './bounds.ts'

/** Software that hands the pages on, from a path of its own: docs/specs/004-interface-design/embedded.md, "Behind another server". */
export type Front = {
  readonly origin: string
  /** The path under which they stand there, without a slash at its end. */
  readonly under: string
}

const PATH = /^(?:\/[\w.~-]+)+$/
const HOST = /^(?:[a-z\d.-]+|\[[\da-f:.]+\])(?::\d+)?$/i
const STYLE = /<style>([^]*?)<\/style>/g

/** Nothing that was sent can hold these, for a quote in it is written as another word. */
const ADDRESSES = / (href|src|action)="\/(?!\/)/g

const inStyle = (style: string, { under }: Front): string =>
  style.replaceAll('url(/', `url(${under}/`)

const inPage = (html: string, front: Front): string =>
  FetchedAhead.without(html)
    .replaceAll(ADDRESSES, ` $1="${front.under}/`)
    .replaceAll(STYLE, (_, style: string) => `<style>${inStyle(style, front)}</style>`)
    .replace('<html ', `<html data-under="${front.under}" `)

const stylesIn = (html: string): readonly string[] =>
  [...html.matchAll(STYLE)].map(([, style]) => String(style))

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

  /** The answer as it has to be there: each address in it begins with that path, and it may go nowhere else. */
  leaving: async (
    answer: Response,
    front: Front,
    framedBy: readonly string[],
  ): Promise<Response> => {
    const headers = new Headers(answer.headers)
    // What lies ready at that address is of other software.
    headers.delete('clear-site-data')
    const { origin, under } = front
    const to = headers.get('location')
    if (to?.startsWith('/') === true) headers.set('location', `${under}${to}`)
    const cookies = headers.getSetCookie()
    headers.delete('set-cookie')
    for (const cookie of cookies) {
      headers.append('set-cookie', cookie.replace('; Path=/;', `; Path=${under}/;`))
    }
    if (headers.get('content-type')?.startsWith('text/html') !== true) {
      return new Response(answer.body, { status: answer.status, headers })
    }

    const html = inPage(await answer.text(), front)
    headers.set(
      'content-security-policy',
      await boundsOf({ styles: stylesIn(html) }, framedBy, `${origin}${under}/`),
    )
    return new Response(html, { status: answer.status, headers })
  },
} as const
