/** A page that lay ready for longer than this is asked for anew as it is opened (default). */
const MOST = 10_000

/** Without an answer it tells of the same again at the next look, and that is no harm. */
const tellLook = (written: string): Promise<unknown> =>
  fetch(location.href, { headers: { 'reflex-looked': written }, keepalive: true }).catch(() => null)

/**
 * A browser may have fetched this page while somebody was still on the one before it, and keeps it for
 * minutes. So it is asked for anew when it is old, or else tells that somebody looks at it now.
 */
export const openFetchedAhead = (): void => {
  const [opened] = performance.getEntriesByType('navigation')
  const wasFetchedAhead =
    opened !== undefined &&
    'deliveryType' in opened &&
    opened.deliveryType === 'navigational-prefetch'
  const { at = '', ahead } = document.documentElement.dataset
  if (wasFetchedAhead && Date.now() - Number(at) > MOST) location.reload()
  else if (ahead !== undefined) void tellLook(at)
}
