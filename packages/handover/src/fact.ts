import { FactAt, type FactCounted, type News } from '@reflex/ledger'
import { Count } from './count.ts'
import { Often } from './often.ts'
import type { Part } from './wording.ts'

/** How each fact is counted: docs/specs/004-interface-design/parts.md, "A fact". */
const HOW = {
  came: 'Problems of which the first error came in this time.',
  proven:
    'Repairs that were found proven in this time: they ran so often without the error that chance explains it once in twenty times.',
  failed: 'Repairs after which their error came again, in this time.',
  errors:
    'Counted from the first error on. A run of a tool or a visit tells the same error once, however often it met it.',
  repositories:
    'Worked out from the numbers that repositories share, so it is about right. Nobody knows which repositories they are.',
  versions: 'The versions that told this error since its first one.',
  rate: 'By the errors of the last 24 hours, or by those of the last 30 days when none came in those.',
  runs: 'The runs of all versions that have the repair.',
  expected:
    'How many errors these runs would have brought, had they come as often as before the repair.',
  'after-repair': 'The errors that came from a version that has the repair.',
  held: 'Repairs of this kind that were proven one after the other, with none between them that did not hold.',
  used: 'Counted over a whole month, week or day, in the time of UTC. A repository is told by the number that it shares, a visitor by the browser itself.',
  new: 'Visitors who were never here before, by what their own browser knows; and repositories that were not seen in the month before.',
  'came-back': 'The share of those of the month, week or day before who came again in this one.',
  'three-months': 'Those who came in this month and in each of the two before it.',
  folders:
    'The places in repositories that it was run on, such as one package of several. Worked out from the numbers that they share, so it is about right.',
  happened:
    'How often the project told it in this time, which is in UTC. What a test does is not counted.',
  lines: 'The lines of this fault since it first came, whether they are kept or not.',
} as const

/** What can be pressed: each number of a sentence says what it counts. */
export type FactName = keyof typeof HOW

/** What can be asked after, for it has an address. */
type Asked = FactCounted['name']

type Who = News['users']

const ONE = {
  repositories: 'repository',
  visitors: 'visitor',
  visits: 'visit',
} as const satisfies Record<Who, string>

/** Repositories are worked out from the numbers that they share; whoever else is counted. */
const about = (who: Who): string => (who === 'repositories' ? 'about ' : '')

const users = (count: number, who: Who): string =>
  about(who) + Count.of(Math.round(count), ONE[who])

/** What each says as it stands alone, as in `188 errors`. */
const SAYS: Readonly<Record<Asked, (value: number, who: Who) => string>> = {
  errors: (value) => Count.of(value, 'error'),
  versions: (value) => Count.of(value, 'version'),
  rate: (value) => {
    const { more, each } = Often.of(value)
    return `about ${more} ${each}`
  },
  runs: (value) => Count.of(value, 'run'),
  expected: (value) => Count.of(Math.round(value), 'error'),
  'after-repair': (value) => Count.of(value, 'error'),
  used: users,
  new: users,
  // A share that is worked out can be a little more than all of them.
  'came-back': (value) => `${Math.round(100 * Math.min(Math.max(value, 0), 1))} %`,
  'three-months': users,
  folders: (value) => `about ${Count.of(Math.round(value), 'folder')}`,
  happened: (value) => Count.of(value, 'time'),
  lines: (value) => Count.of(value, 'line'),
}

export const Fact = {
  names: Object.keys(HOW).filter((name): name is FactName => name in HOW),

  /** Whether a fact can be asked after. The others only say how they are counted. */
  hasAddress: (name: FactName): name is Asked => name in SAYS,

  how: (name: FactName): string => HOW[name],

  /** A fact within a sentence, for whoever asks after it to find that one alone. */
  part: (fact: Parameters<typeof FactAt.behind>[0], text: string): Part => ({
    is: 'fact',
    text,
    fact: fact.name,
    at: FactAt.behind(fact),
  }),

  /** What a fact says, alone. */
  says: ({ name }: Pick<FactCounted, 'name'>, value: number, who: Who): string =>
    SAYS[name](value, who),
} as const
