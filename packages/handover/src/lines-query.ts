/** What stands in an address, in its order. */
export type LinesQuery = readonly (readonly [name: string, value: string])[]

export const LinesQuery = {
  written: (query: LinesQuery): string => {
    const words = new URLSearchParams(query.map(([name, value]) => [name, value])).toString()
    return `?${words}`
  },

  without: (query: LinesQuery, ...names: readonly string[]): LinesQuery =>
    query.filter(([name]) => !names.includes(name)),

  /** With this in the place of whatever it had by that name. */
  withOne: (query: LinesQuery, name: string, value: string): LinesQuery => [
    ...LinesQuery.without(query, name),
    [name, value],
  ],
} as const
