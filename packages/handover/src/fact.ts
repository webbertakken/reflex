/** What can be asked after: each number of a sentence says what it counts. */
export type FactName = keyof typeof HOW

/** How each fact is counted: docs/specs/004-interface-design/parts.md, "A fact". */
const HOW = {
  came: 'Problems of which the first error came in this time.',
  proven:
    'Repairs that were found proven in this time: they ran so often without the error that chance explains it once in twenty times.',
  failed: 'Repairs after which their error came again, in this time.',
  errors:
    'Counted from the first error on. A run of a tool or a visit tells the same error once, however often it met it.',
  projects:
    'Worked out from the numbers that projects share, so it is about right. Nobody knows which projects they are.',
  versions: 'The versions that told this error since its first one.',
  rate: 'By the errors of the last 24 hours, or by those of the last 30 days when none came in those.',
  runs: 'The runs of all versions that have the repair.',
  expected:
    'How many errors these runs would have brought, had they come as often as before the repair.',
  held: 'Repairs of this kind that were proven one after the other, with none between them that did not hold.',
  used: 'Counted over the last whole month, in the time of UTC. A project is told by the number that it shares, a visitor by the browser itself.',
  'came back': 'The share of those of the month before who came again in this one.',
  'three months': 'Those who came in this month and in each of the two before it.',
} as const

export const Fact = {
  how: (name: FactName): string => HOW[name],
  names: Object.keys(HOW).filter((name): name is FactName => name in HOW),
} as const
