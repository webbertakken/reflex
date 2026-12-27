const MINUTE = 60_000

/** How often each thing came within the minute that it is, and nothing of any minute before it. */
export type PerMinute = {
  /** Counts one more of it, and says how many that makes. */
  readonly timesOf: (what: string) => number
  /** The same without one more. */
  readonly timesNow: (what: string) => number
  /** How long this minute still lasts, in seconds and at least one. */
  readonly secondsLeft: () => number
}

export const PerMinute = {
  count: (now: () => number): PerMinute => {
    const times = new Map<string, number>()
    let minute = 0

    const timesNow = (what: string): number => {
      const current = Math.floor(now() / MINUTE)
      if (current !== minute) times.clear()
      minute = current
      return times.get(what) ?? 0
    }

    return {
      timesNow,

      timesOf: (what) => {
        const more = timesNow(what) + 1
        times.set(what, more)
        return more
      },

      secondsLeft: () => Math.ceil((MINUTE - (now() % MINUTE)) / 1000),
    }
  },
} as const
