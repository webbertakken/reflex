import { FetchedAhead } from '@reflex/page'
import { boundsOf } from './bounds.ts'
import type { Front } from './front.ts'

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

/** The answer as it has to be there: each address in it begins with that path, and it may go nowhere else. */
export const leaving = async (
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
}
