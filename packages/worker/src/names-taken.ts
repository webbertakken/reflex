import type { Named } from '@reflex/ledger'

/** How many events still go by their own words, and the first of those. */
export const namesTaken = ({ events, without: [first, ...more] }: Named): string =>
  first === undefined
    ? `Each of its ${events} events has a name.`
    : `Events without a name: ${more.length + 1} of ${events}, such as ${first.join(', ')}.`
