import type { Noted } from '@reflex/strangers'
import type { Asked } from './asked.ts'

/** What no answer is without, so that no page of another site can make use of it. */
export const GUARDS = {
  'cache-control': 'no-store',
  'cross-origin-resource-policy': 'same-origin',
  'x-content-type-options': 'nosniff',
}

/** An answer in words. */
export const say = (
  status: number,
  words: string,
  headers: Record<string, string> = {},
): Response =>
  new Response(words === '' ? null : words, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', ...GUARDS, ...headers },
  })

export const nothingHere = (): Response => say(404, 'There is nothing here.')

/** A browser asks again by itself after so many seconds, and whoever else reads this is told when to. */
export const beingRenewed = (after = 2): Response =>
  say(503, 'A new version of Reflex is being put in its place. This page opens in a few seconds.', {
    'retry-after': String(after),
    refresh: String(after),
  })

/** The same address, which a Worker of the newer code answers next. */
export const askAgain = (request: Request): Response =>
  say(307, 'A new version of Reflex is there. Ask again.', { location: request.url })

export const noProject = (): Response => say(404, 'There is no such project here.')

export const nothingChanged = ({ refused }: { readonly refused: string }): Response =>
  say(409, `Nothing changed: ${refused}.`)

export const tooLong = (most: number, note: (noted: Noted) => void): Response => {
  note({ level: 'warn', what: 'more came than there may be' })
  return say(413, `This takes at most ${most / 1024} KB.`)
}

/** What somebody just did is on the next page, so a browser lets go of each that it fetched before that. */
export const lettingGo = (answer: Response): Response => {
  answer.headers.set('clear-site-data', '"prefetchCache"')
  return answer
}

/** How many things that were left out of a message are named in its answer. */
const MOST_WHYS = 5

/** What Reflex says to a message that it took: nothing, unless it left something of it out. */
export const taken = (
  leftOut: readonly string[],
  project: string,
  note: (noted: Noted) => void,
): Response => {
  if (leftOut.length === 0) return say(204, '')

  const more = leftOut.length - MOST_WHYS
  const why = [...leftOut.slice(0, MOST_WHYS), ...(more > 0 ? [`and ${more} more`] : [])].join('; ')
  note({ level: 'warn', what: 'something of a message was left out', project, why })
  return say(200, `Left out: ${why}. All else is taken.`)
}

export const wantsHtml = (request: Request): boolean =>
  request.headers.get('accept')?.includes('text/html') === true

/** The same for whoever only reads. */
export const onlyRead =
  (read: (name: string, asked: Asked) => Promise<Response>) =>
  async (name: string, asked: Asked): Promise<Response> =>
    asked.request.method === 'GET' ? read(name, asked) : nothingHere()
