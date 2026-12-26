import type { News, ProblemInNews, ProblemState } from '@reflex/ledger'
import { Task, type Question } from '@reflex/tasks'
import { Clock } from './clock.ts'
import type { Answer } from './first-page.ts'

// A night of made-up products, for the tests of whatever tells of one.

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const at = (moment: string) => Date.parse(moment)
export const now = at('2026-12-26T08:40:00Z')
export const since = at('2026-12-25T23:10:00Z')
export const clock = Clock.at(now, 'UTC')

export const NONE = { all: 0, first: [] }

export const quiet: News = {
  users: 'visits',
  lastMessage: now - 2000,
  came: 0,
  proven: 0,
  failed: 0,
  problems: {
    new: NONE,
    asking: NONE,
    back: NONE,
    proven: NONE,
    repaired: NONE,
    'in hand': NONE,
    waiting: NONE,
  },
  trusts: [],
  used: { by: 612, cameBack: null, threeMonths: null },
}

/** The hours of a problem in which something came, or was missed. */
export const hoursOf = (
  came: Record<number, number>,
  missed: Record<number, number> = {},
): ProblemInNews['hours'] => {
  const eachHour = Array.from({ length: 24 }, (_, hour) => hour)
  return {
    from: at('2026-12-25T09:00:00Z'),
    came: eachHour.map((hour) => came[hour] ?? 0),
    missed: eachHour.map((hour) => missed[hour] ?? 0),
  }
}

export const problem = (number: number, about: Partial<ProblemInNews> = {}): ProblemInNews => ({
  number,
  place: 'machine',
  step: 'unpack',
  sentence: {
    words: 'no space left on device while unpacking [archive]',
    owner: 'product',
    means: 'Downloads run out of disk while they unpack.',
  },
  first: at('2026-12-26T03:12:00Z'),
  onlyCounted: false,
  errors: 188,
  versions: [
    { version: { name: '1.0.4', cameOut: since }, errors: 188, runs: 900 },
    { version: { name: '1.0.5', cameOut: since }, errors: 0, runs: 9 },
  ],
  ranOn: [],
  standing: { state: 'new' },
  task: null,
  wentByItself: false,
  acts: [],
  rate: { errors: 187, during: 5.5 * HOUR },
  hours: hoursOf({}),
  ...about,
})

export const answer = (
  product: string,
  problems: Partial<Record<ProblemState, readonly ProblemInNews[]>>,
  news: Partial<News> = {},
): Answer => ({
  product,
  news: {
    ...quiet,
    problems: {
      ...quiet.problems,
      ...Object.fromEntries(
        Object.entries(problems).map(([state, first]) => [state, { all: first.length, first }]),
      ),
    },
    ...news,
  },
})

export const inHand = (question?: Question): Task => {
  const agent = 'mender-1'
  const taken = Task.after(Task.put('repair', since), { does: 'take', agent }, now - HOUR)
  if ('refused' in taken) throw new Error(taken.refused)
  if (question === undefined) {
    const alive = Task.after(taken.task, { does: 'alive', agent }, now - 40_000)
    if ('refused' in alive) throw new Error(alive.refused)
    return alive.task
  }

  const asked = Task.after(taken.task, { does: 'ask', agent, question }, at('2026-12-26T07:52:00Z'))
  if ('refused' in asked) throw new Error(asked.refused)
  return asked.task
}

export const repairedIn = (version: string): Task => ({
  asks: 'repair',
  state: 'repaired',
  agent: 'mender-1',
  version,
  at: since,
})

export const harbour = answer(
  'harbour',
  {
    new: [problem(51, { hours: hoursOf({ 18: 100, 23: 88 }) })],
    asking: [
      problem(48, {
        sentence: { words: 'too many requests: [registry]', owner: 'product' },
        first: at('2026-12-24T10:00:00Z'),
        errors: 240,
        versions: ['1.0.3', '1.0.4', '1.0.5'].map((name) => ({
          version: { name, cameOut: since },
          errors: 80,
          runs: 900,
        })),
        task: inHand({
          words: 'Wait and try again, or download from the mirror instead?',
          choices: ['Wait', 'Use the mirror'],
          pick: 0,
        }),
        rate: { errors: 120, during: DAY },
      }),
    ],
    proven: [
      problem(42, {
        sentence: { words: 'x', owner: 'product', means: 'The licence file is written again.' },
        standing: { state: 'proven', expected: 31.2 },
        hours: hoursOf({}, { 20: 11.2, 21: 20 }),
        task: repairedIn('1.0.4'),
      }),
    ],
    'in hand': [
      problem(50, {
        standing: { state: 'in hand' },
        task: inHand(),
        sentence: null,
        wentByItself: true,
      }),
    ],
  },
  {
    came: 9,
    proven: 6,
    users: 'projects',
    used: { by: 9654.7, cameBack: 0.951, threeMonths: 8612.2 },
  },
)

export const tram = answer(
  'tram',
  {
    back: [
      problem(49, {
        sentence: { words: 'cannot read parentNode of null', owner: 'product' },
        standing: { state: 'back', expected: 6.1, came: 6 },
        task: repairedIn('2.31.0'),
        rate: { errors: 6, during: DAY },
      }),
    ],
    repaired: [
      problem(46, {
        standing: {
          state: 'being proven',
          expected: 1,
          thirds: 1,
          runs: 300,
          needed: 900,
          since: now - 3 * HOUR,
        },
        task: repairedIn('4.8.1'),
      }),
    ],
  },
  {
    failed: 1,
    users: 'visitors',
    trusts: [{ kind: 'a picture that is gone', held: 5 }],
    used: { by: 5168, cameBack: 0.08, threeMonths: 213 },
  },
)

export const ferry = answer('ferry', {})
