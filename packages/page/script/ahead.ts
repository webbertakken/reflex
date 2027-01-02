/** A page that lay ready for longer than this is asked for anew as it is opened (default). */
const MOST = 10_000

/** A browser may have fetched this page while somebody was still on the one before it, and keeps it for minutes. */
export const askAnewIfOld = (): void => {
  const [opened] = performance.getEntriesByType('navigation')
  const wasFetchedAhead =
    opened !== undefined &&
    'deliveryType' in opened &&
    opened.deliveryType === 'navigational-prefetch'
  const written = Number(document.documentElement.dataset['at'])
  if (wasFetchedAhead && Date.now() - written > MOST) location.reload()
}
