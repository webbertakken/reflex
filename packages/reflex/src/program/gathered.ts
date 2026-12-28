/** As often as one thing may have come in one message: docs/specs/009-sending/messages.md. */
const MOST_TIMES = 10_000

export type Gathered<One> = {
  /** Adds one, and says whether there is no room for another that differs. */
  readonly add: (one: One) => boolean
  /** Each that differs with how often it came. What came more often than one message holds stays. */
  readonly taken: () => readonly { readonly one: One; readonly times: number }[]
  /** How many wait that differ. */
  readonly size: () => number
}

/** What is the same gathers here into one with a number, so that a flood is a single thing to tell. */
export const Gathered = {
  upTo: <One>(most: number): Gathered<One> => {
    const gathered = new Map<string, { one: One; times: number }>()

    return {
      add: (one) => {
        const key = JSON.stringify(one)
        const { times } = gathered.get(key) ?? { times: 0 }
        gathered.set(key, { one, times: times + 1 })
        return gathered.size >= most
      },
      taken: () =>
        [...gathered].map(([key, { one, times }]) => {
          if (times > MOST_TIMES) gathered.set(key, { one, times: times - MOST_TIMES })
          else gathered.delete(key)
          return { one, times: Math.min(times, MOST_TIMES) }
        }),
      size: () => gathered.size,
    }
  },
} as const
