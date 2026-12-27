/** A cookie of this host alone: `__Host-` keeps the other hosts of its domain from setting it. */
const nameOf = (name: string): string => `__Host-reflex-${name}`

export const Cookie = {
  /** The `Set-Cookie` that keeps it for so many seconds, where no script can read it. */
  kept: (name: string, value: string, seconds: number, within = 'SameSite=Lax'): string =>
    `${nameOf(name)}=${value}; Max-Age=${seconds}; Path=/; HttpOnly; Secure; ${within}`,

  read: (cookies: string | null, name: string): string | null => {
    const begins = `${nameOf(name)}=`
    const found = (cookies ?? '').split(/; ?/).find((one) => one.startsWith(begins))
    return found?.slice(begins.length) ?? null
  },
} as const
