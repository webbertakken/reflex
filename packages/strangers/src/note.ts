import { PerMinute } from './per-minute.ts'

/** Something that Reflex writes down about itself. No word of a stranger is ever in it. */
export type Noted = {
  readonly level: 'info' | 'warn' | 'error'
  readonly what: string
  /** By the names of both, such as `mona/harbour`. */
  readonly project?: string
  readonly account?: string
  readonly why?: string
  /** The number at GitHub of a person who is signed in. */
  readonly who?: number
}

/** The first ten times, then the 100th, the 1,000th and so on. */
const isWritten = (times: number): boolean => times < 10 || /^10+$/.test(String(times))

/**
 * Writes it down where whoever runs this Reflex reads what it says. What happens often within a
 * minute takes ever fewer lines, or a stranger could fill the log.
 */
export const noteWith = (timesOf: PerMinute['timesOf']) => {
  return ({ level, ...noted }: Noted): void => {
    // Whoever is named here is no stranger, and all that they did has to be found again.
    if (noted.who !== undefined) {
      console[level](JSON.stringify(noted))
      return
    }
    const times = timesOf(`${level} ${noted.account} ${noted.project} ${noted.what}`)
    if (!isWritten(times)) return
    console[level](JSON.stringify(times < 10 ? noted : { ...noted, times }))
  }
}

export const note = noteWith(PerMinute.count(Date.now).timesOf)
