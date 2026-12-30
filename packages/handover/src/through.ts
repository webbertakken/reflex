import { Count } from './count.ts'

/**
 * How many came to the last of some steps, of those at the first, as in `10 of 42`. A sum would count
 * whoever went on once for each. A step that was counted later than the next has too few.
 */
export const throughOf = (counts: readonly number[]): string => {
  const [first, last] = [Number(counts.at(0)), Number(counts.at(-1))]
  return last > first ? Count.inDigits(last) : `${Count.inDigits(last)} of ${Count.inDigits(first)}`
}

/**
 * Those that somebody can have come through. A step before one to which more came was counted later
 * than that, and would say that nobody took it.
 */
export const takenOf = <Step>(
  steps: readonly Step[],
  countOf: (step: Step) => number,
): readonly Step[] =>
  steps.filter(
    (step, nth) => nth === 0 || steps.slice(nth).every((one) => countOf(one) <= countOf(step)),
  )
