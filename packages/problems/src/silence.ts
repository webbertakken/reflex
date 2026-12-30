/** How many errors came in how long, and for how long none has come since. */
export type Came = {
  readonly errors: number
  readonly during: number
  readonly silentFor: number
  /** The longest that none came before another one did, where that ever was. */
  readonly pause?: number
}

const HOUR = 3_600_000

/** That it stopped is wrong once in so many times, as a proof is. */
const WRONG_ONCE_IN = 20

/**
 * How likely it is that none came for so long. Errors that come at any moment alike all miss a part
 * of the time as often as the rest of it is long, once for each of them.
 */
const chanceOf = (none: number, { errors, during }: Omit<Came, 'silentFor'>): number =>
  (1 - Math.min(none / during, 1)) ** errors

/** Errors that do not come say that no more are to be expected, long before a repair is proven. */
export const Silence = {
  /**
   * Whether chance hardly explains that none came at the end of this time. Less than an hour says
   * nothing, however many came before it, nor does a silence that they came back from before.
   */
  isBeyondChance: (came: Came): boolean =>
    came.errors > 0 &&
    came.silentFor >= HOUR &&
    came.silentFor > (came.pause ?? 0) &&
    chanceOf(came.silentFor, came) * WRONG_ONCE_IN <= 1,

  /**
   * Whether they come many at a time, so that so many an hour says nothing of the next one. Each
   * error could have begun the pause between them, and only the longest one is known.
   */
  isInBursts: <Counted extends Omit<Came, 'silentFor'>>(
    came: Counted,
  ): came is Counted & { readonly pause: number } =>
    came.pause !== undefined &&
    came.errors > 0 &&
    came.errors * chanceOf(came.pause, came) * WRONG_ONCE_IN <= 1,

  /** Whether they come so, and this is a pause as long as one before it at most. */
  isBetweenBursts: (came: Came): came is Came & { readonly pause: number } =>
    came.pause !== undefined &&
    came.silentFor >= HOUR &&
    came.silentFor <= came.pause &&
    Silence.isInBursts(came),
} as const
