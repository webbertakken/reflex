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

export const wantsHtml = (request: Request): boolean =>
  request.headers.get('accept')?.includes('text/html') === true
