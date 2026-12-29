import type { MeasurementTaken } from '@reflex/ledger'

/** So many are named, and the others are counted. */
const MOST_NAMED = 20

type Said = { readonly one: string; readonly many: (count: number) => string }

const isIn = (state: MeasurementTaken['state']) => (one: MeasurementTaken) => one.state === state

/** What is worth a word, the most urgent first. */
const PARTS: readonly (readonly [Said, (one: MeasurementTaken) => boolean])[] = [
  [
    { one: 'One went over its budget:', many: (count) => `${count} went over their budget:` },
    ({ state, was }) => state === 'over' && was !== 'over',
  ],
  [
    { one: 'One is still over its budget:', many: (count) => `${count} are still over it:` },
    ({ state, was }) => state === 'over' && was === 'over',
  ],
  [
    {
      one: 'One was over its budget once. Measure it again, for one round may be chance:',
      many: (count) =>
        `${count} were over their budget once. Measure them again, for one round may be chance:`,
    },
    isIn('over once'),
  ],
  [
    {
      one: 'One is too close to its budget to tell:',
      many: (count) => `${count} are too close to their budget to tell:`,
    },
    isIn('too close'),
  ],
  [
    { one: 'One is within its budget again:', many: (count) => `${count} are within it again:` },
    ({ state, was }) => state === 'back' && was === 'over',
  ],
]

const counted = (count: number, what: string): string =>
  count === 1 ? `One ${what}` : `${count} ${what}s`

/** What the makers hear once their rounds were taken: docs/specs/015-measurements/measurements.md, "How it comes in". */
export const roundsTaken = (rounds: number, taken: readonly MeasurementTaken[]): string => {
  const parts = PARTS.flatMap(([{ one, many }, is]) => {
    const those = taken.filter(is)
    if (those.length === 0) return []

    const more = those.length - MOST_NAMED
    return [
      those.length === 1 ? one : many(those.length),
      ...those.slice(0, MOST_NAMED).map(({ group, name }) => `- ${group}, ${name}`),
      ...(more > 0 ? [`- and ${more} more`] : []),
    ]
  })
  const came = `${counted(rounds, 'round')} came, of ${counted(taken.length, 'measurement').toLowerCase()}.`
  return [came, ...(parts.length === 0 ? ['Nothing is over its budget.'] : parts)].join('\n')
}
