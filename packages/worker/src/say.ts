import type { Noted } from '@reflex/strangers'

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

export const noProject = (): Response => say(404, 'There is no such project here.')

export const nothingChanged = ({ refused }: { readonly refused: string }): Response =>
  say(409, `Nothing changed: ${refused}.`)

export const tooLong = (most: number, note: (noted: Noted) => void): Response => {
  note({ level: 'warn', what: 'more came than there may be' })
  return say(413, `This takes at most ${most / 1024} KB.`)
}

/** What broke, for the log alone. */
export const whyOf = (error: unknown): string =>
  error instanceof Error ? `${error.stack}` : String(error)

export const wantsHtml = (request: Request): boolean =>
  request.headers.get('accept')?.includes('text/html') === true
