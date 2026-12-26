/** A version of a product, by the name that the product itself tells. */
export type Version = {
  readonly name: string
  /** The moment at which Reflex first heard of it. */
  readonly cameOut: number
}

/** The number in a name, as in 1.0.4, v1.0.4 and cli@1.0.4-rc.1. */
const NUMBER = /\d+(?:\.\d+)+/

const byNumber = new Intl.Collator('en', { numeric: true })

/** Whether both have a number, and the first has the lower one. */
const isLower = (one: Version, other: Version): boolean => {
  const [low, high] = [one, other].map(({ name }) => NUMBER.exec(name)?.[0])
  return low !== undefined && high !== undefined && byNumber.compare(low, high) < 0
}

export const Version = {
  /**
   * Whether a version holds the repair that another one came out with. Time alone would find it in
   * an old version that somebody runs for the first time, and the number alone in a higher one that
   * was out before the repair was made.
   */
  holds: (version: Version, repair: Version): boolean =>
    version.name === repair.name ||
    (version.cameOut >= repair.cameOut && !isLower(version, repair)),
} as const
