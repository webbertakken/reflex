/** Whole things of what is worked out: a part of one is carried over to the next, so that their sum holds. */
export const inWhole = (counts: readonly number[], each = 1): number[] => {
  let carried = 0
  return counts.map((count) => {
    const whole = Math.max(0, Math.round(carried + count / each))
    carried += count / each - whole
    return whole
  })
}
