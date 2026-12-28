import { PerMinute } from './per-minute.ts'

/** How many requests one of them may send: docs/specs/009-sending/messages.md, "How much is taken". */
const MOST_A_MINUTE = 60

/** An IPv4 address as a server writes it that listens to both kinds. */
const WRITTEN_AS_IPV6 = /^::ffff:(?=\d+\.)/i

/** The first four groups of an IPv6 address, for whoever has one address has all that begin so. */
const firstHalf = (address: string): string => {
  const [before = [], after = []] = address.split('::').map((part) => part.split(':'))
  const leftOut = Array<string>(Math.max(0, 8 - before.length - after.length)).fill('0')
  return [...before, ...leftOut, ...after].slice(0, 4).join(':')
}

const knownAs = (address: string): string => {
  const plain = address.replace(WRITTEN_AS_IPV6, '')
  return plain.includes(':') ? firstHalf(plain) : plain
}

/**
 * Counts what comes within a minute, and takes so much of each. Whoever comes without a key is told
 * apart by the IP address that it comes from, and anybody else by a name.
 */
export type Strangers = {
  readonly mostAMinute: number
  /**
   * Counts one more request from there, and says how many seconds it has to wait: 0 when it is taken.
   * `most` is for an address that many people share.
   */
  readonly waitOf: (address: string, most?: number) => number
  /** Whether it has sent more from there than there may be, without counting. */
  readonly isSpent: (address: string) => boolean
}

export const Strangers = {
  /** All addresses are forgotten when the minute is over. */
  count: (now: () => number, mostAMinute = MOST_A_MINUTE): Strangers => {
    const { timesOf, timesNow, secondsLeft } = PerMinute.count(now)

    return {
      mostAMinute,
      waitOf: (address, most = mostAMinute) =>
        timesOf(knownAs(address)) > most ? secondsLeft() : 0,
      isSpent: (address) => timesNow(knownAs(address)) > mostAMinute,
    }
  },
} as const
