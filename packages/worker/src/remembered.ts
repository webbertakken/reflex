/** What was found lately, so that it is not asked for again with every message. */
export type Remembered<Found> = {
  /** What is remembered under this name, or what is found now. That there is nothing is never remembered. */
  readonly recall: (name: string, find: () => Promise<Found | null>) => Promise<Found | null>
}

/** For how long something counts that may have changed since. */
const LASTS = 60_000

/** How many of them there may be, for anybody can think up a name. */
const MOST = 10_000

export const Remembered = {
  of: <Found>(now: () => number, most = MOST): Remembered<Found> => {
    const kept = new Map<string, { readonly found: Found; readonly until: number }>()

    return {
      recall: async (name, find) => {
        const before = kept.get(name)
        if (before !== undefined && before.until > now()) return before.found

        kept.delete(name)
        const found = await find()
        if (found === null) return null

        const [oldest] = kept.keys()
        if (kept.size >= most && oldest !== undefined) kept.delete(oldest)
        kept.set(name, { found, until: now() + LASTS })
        return found
      },
    }
  },
} as const
