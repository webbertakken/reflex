import { isFramed, under } from './dom.ts'
import { showAgain } from './fresh.ts'

/** 400 days: Chrome keeps no cookie for longer. */
const LASTS = 400 * 86_400

const isRemembered = (cookie: string): boolean => document.cookie.split('; ').includes(cookie)

/** In a frame a browser keeps a cookie only for the software around it, if it keeps any. */
const boundsOfCookie = (): string => {
  if (isFramed) return 'SameSite=None; Secure; Partitioned'
  return location.protocol === 'https:' ? 'SameSite=Lax; Secure' : 'SameSite=Lax'
}

/**
 * Remembers in which time zone somebody reads, for no browser tells that by itself. A page with the
 * times of another one is shown again, which is no second look at it.
 */
export const tellZone = async (): Promise<void> => {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  const cookie = `reflex-zone=${timeZone}`
  if (isRemembered(cookie)) return

  document.cookie = `${cookie}; Max-Age=${LASTS}; Path=${under}/; ${boundsOfCookie()}`

  const address = new URL(location.href)
  const { zone } = document.documentElement.dataset
  if (zone === timeZone || address.searchParams.has('zone')) return

  // A browser that remembers nothing is told apart by nothing but the address.
  if (!isRemembered(cookie)) {
    address.searchParams.set('zone', timeZone)
    history.replaceState(history.state, '', address)
  }
  await showAgain({ isLook: false })
}
