/** How many errors came in how long, and for how long none has come since. */
export type Came = { readonly errors: number; readonly during: number; readonly silentFor: number }

const HOUR = 3_600_000

/** That it stopped is wrong once in so many times, as a proof is. */
const WRONG_ONCE_IN = 20

/** Errors that do not come say that no more are to be expected, long before a repair is proven. */
export const Silence = {
  /**
   * Whether chance hardly explains that none came at the end of this time. Errors that come at any
   * moment alike all miss that end as often as the rest of the time is long, once for each of them.
   * Less than an hour says nothing, however many came before it.
   */
  isBeyondChance: ({ errors, during, silentFor }: Came): boolean =>
    errors > 0 &&
    silentFor >= HOUR &&
    (1 - Math.min(silentFor / during, 1)) ** errors * WRONG_ONCE_IN <= 1,
} as const
