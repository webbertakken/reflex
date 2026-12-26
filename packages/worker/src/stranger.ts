/** The first four groups of an IPv6 address, for whoever has one address has all that begin so. */
const firstHalf = (address: string): string => {
  const [before = [], after = []] = address.split('::').map((part) => part.split(':'))
  const leftOut = Array<string>(Math.max(0, 8 - before.length - after.length)).fill('0')
  return [...before, ...leftOut, ...after].slice(0, 4).join(':')
}

/** Somebody who sends without a key, and is told apart by the address that it comes from. */
export const Stranger = {
  /** Cloudflare writes the address down, and so does a proxy before any other `workerd`. */
  of: ({ headers }: Request): string => {
    const address = headers.get('cf-connecting-ip') ?? ''
    return address.includes(':') ? firstHalf(address) : address
  },
} as const
