import { showAgain } from './fresh.ts'

/** 400 days: Chrome keeps no cookie for longer. */
const LASTS = 400 * 86_400

const isRemembered = (cookie: string): boolean => document.cookie.split('; ').includes(cookie)

/**
 * Remembers in which time zone somebody reads, for no browser tells that by itself. A page with the
 * times of another one is shown again, which is no second look at it.
 */
export const tellZone = async (): Promise<void> => {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  const cookie = `reflex-zone=${timeZone}`
  if (isRemembered(cookie)) return

  const only = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${cookie}; Max-Age=${LASTS}; Path=/; SameSite=Lax${only}`
  if (isRemembered(cookie) && document.documentElement.dataset['zone'] !== timeZone) {
    await showAgain({ isLook: false })
  }
}
