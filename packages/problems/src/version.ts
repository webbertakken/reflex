/** A version of a project, by the name that the project itself tells. */
export type Version = {
  readonly name: string
  /** The moment at which Reflex first heard of it. */
  readonly cameOut: number
}

const DAY = 86_400_000

const LONGEST_NAME = 64

/** Numbers and the names of stages, as in 1.0.4, v2.1.0-rc.1 and 2026.12.26; or a commit. */
const NAME =
  /^(?:v?\d+(?:[.-](?:\d+|alpha|beta|rc|pre|preview|next|canary|nightly|dev))*|[\da-f]{7,})$/

const COMMIT = /^[\da-f]{7,}$/

/** The number in a name; a commit has none. */
const NUMBER = /\d+(?:\.\d+)+/

/** Whoever compares no versions does not carry this, for it takes some 10 ms to load. */
const byNumber = /* @__PURE__ */ new Intl.Collator('en', { numeric: true })

/** Whether both have a number, and the first has the lower one. */
const isLower = (one: Version, other: Version): boolean => {
  const [low, high] = [one, other].map(({ name }) => NUMBER.exec(name)?.[0])
  return low !== undefined && high !== undefined && byNumber.compare(low, high) < 0
}

export const Version = {
  /**
   * Whether this can be the name of a version. Anybody can send one, and an agent reads it, so a
   * name has no room for a sentence.
   */
  isName: (name: string): boolean => name.length <= LONGEST_NAME && NAME.test(name),

  /** Whether it is called by a commit, which nobody knows by heart. */
  isCommit: (name: string): boolean => COMMIT.test(name),

  /** Those that came out on the day that began then, or from noon of the day before. */
  outBy: (dayBegan: number, versions: readonly Version[]): readonly Version[] =>
    versions.filter(({ cameOut }) => cameOut >= dayBegan - DAY / 2 && cameOut < dayBegan + DAY),

  /** Whether a version can hold it as far as its number goes, whenever it came out. */
  mayHold: (version: Version, repair: Version): boolean => !isLower(version, repair),

  /**
   * Whether a version holds the repair that another one came out with. Time alone would find it in
   * an old version that somebody runs for the first time, and the number alone in a higher one that
   * was out before the repair was made.
   */
  holds: (version: Version, repair: Version): boolean =>
    version.name === repair.name ||
    (version.cameOut >= repair.cameOut && !isLower(version, repair)),

  /** The last of them: an old one that somebody runs for the first time is not. */
  last: (versions: readonly [Version, ...Version[]]): Version =>
    versions.reduce((last, one) => (Version.holds(one, last) ? one : last)),
} as const
