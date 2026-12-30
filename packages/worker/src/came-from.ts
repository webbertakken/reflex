import { Address } from './address.ts'

/** The page that somebody came from, with what they had asked of it. */
export const cameFrom = (request: Request, url: URL, atHome: boolean): string => {
  const from = URL.parse(request.headers.get('referer') ?? '')
  if (from?.origin !== url.origin) return '/'
  return `${Address.read(from.pathname, atHome) === null ? '/' : from.pathname}${from.search}`
}
