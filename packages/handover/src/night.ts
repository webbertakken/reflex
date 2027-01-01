import { Course } from '@reflex/counting'
import type {
  AboutProblem,
  FactNow,
  HappenedThere,
  News,
  ProblemInNews,
  ProblemState,
  ProjectWhole,
  Pulse,
  WhyInNews,
} from '@reflex/ledger'
import { GoingOn } from '@reflex/problems'
import { Task, type Act, type Question } from '@reflex/tasks'
import { Clock } from './clock.ts'
import type { Answer } from './first-page.ts'
import { Pressing } from './pressing.ts'

type CountedInNews = Extract<WhyInNews, { readonly measured: null }>

// A night of made-up projects, for the tests of whatever tells of one.

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const at = (moment: string) => Date.parse(moment)
export const now = at('2026-12-26T08:40:00Z')
export const since = at('2026-12-25T23:10:00Z')
export const clock = Clock.at(now, 'UTC')

export const NONE = { all: 0, first: [] }

const NO_WHYS = { asking: NONE, answered: NONE, 'in hand': NONE, waiting: NONE }

/** The 24 hours before, in which something ran in each but where it is said otherwise. */
export const pulseOf = (
  vital: Partial<Pulse['vital']> = {},
  {
    ran,
    did = null,
    errors = {},
    mended = {},
    bad = null,
    felt = [],
  }: {
    readonly ran?: number
    readonly did?: Pulse['did']
    readonly errors?: Record<number, number>
    readonly mended?: Record<number, number>
    readonly bad?: Pulse['bad']
    readonly felt?: Pulse['felt']
  } = {},
): Pulse => ({
  vital: {
    counts: 'visits',
    each: [612, 40],
    lately: { now: 612, before: 604, isWorkedOut: false },
    ...vital,
  },
  from: at('2026-12-25T09:00:00Z'),
  ran: Array.from({ length: 24 }, () => ran ?? 25),
  did,
  errors: Array.from({ length: 24 }, (_, hour) => errors[hour] ?? 0),
  mended: Array.from({ length: 24 }, (_, hour) => mended[hour] ?? 0),
  bad,
  felt,
})

export const quiet: News = {
  users: 'visits',
  hasNotes: false,
  hasOnlyNotes: false,
  lastMessage: now - 2000,
  messages: { month: 2026 * 12 + 11, came: 402, refused: 0, nearest: 402 },
  measured: null,
  came: 0,
  proven: 0,
  failed: 0,
  problems: {
    new: NONE,
    asking: NONE,
    back: NONE,
    closed: NONE,
    proven: NONE,
    repaired: NONE,
    'in hand': NONE,
    waiting: NONE,
  },
  pressing: { new: 0, back: 0 },
  whys: NO_WHYS,
  trusts: [],
  reports: { asking: NONE, waiting: NONE, 'in hand': NONE },
  isAutofixed: false,
  leftOut: null,
  pulse: pulseOf(),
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

/** So many errors in this time, of which those of a day are all that came. */
export const rateOf = (errors: number, during: number, silentFor = 0): ProblemInNews['rate'] => {
  const rate = { errors, during, silentFor }
  return { ...rate, goesOn: during <= DAY && GoingOn.is(errors + 1, rate) }
}

export const problem = (number: number, about: Partial<ProblemInNews> = {}): ProblemInNews => ({
  closing: null,
  number,
  place: 'machine',
  step: 'unpack',
  called: null,
  harm: null,
  file: null,
  measured: null,
  sentence: {
    words: 'no space left on device while unpacking [archive]',
    owner: 'project',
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
  spots: [],
  pages: [],
  standing: { state: 'new' },
  task: null,
  wentByItself: false,
  rate: rateOf(187, 5.5 * HOUR),
  hours: hoursOf({}),
  ...about,
})

const pressingIn = (problems: readonly ProblemInNews[] = []): number =>
  problems.filter(Pressing.goesOn).length

export const answer = (
  project: string,
  problems: Partial<Record<ProblemState, readonly ProblemInNews[]>>,
  news: Partial<News> = {},
): Answer => ({
  project,
  news: {
    ...quiet,
    problems: {
      ...quiet.problems,
      ...Object.fromEntries(
        Object.entries(problems).map(([state, first]) => [state, { all: first.length, first }]),
      ),
    },
    pressing: { new: pressingIn(problems.new), back: pressingIn(problems.back) },
    ...news,
  },
})

/** All that a project tells on its own page, of which most is nothing. */
export const wholeOf = (
  news: Partial<News>,
  used: Partial<ProjectWhole['usedOverTime']> = {},
  onlyCounted: readonly ProblemInNews[] = [],
): ProjectWhole => ({
  news: { ...quiet, ...news },
  autofix: { since: null, open: 0, most: 30, isFull: false },
  onlyCounted: { all: onlyCounted.length, first: onlyCounted },
  usedOverTime: { months: [], weeks: [], days: [], ...used },
  ways: null,
  thisWeek: null,
  reported: 0,
})

/** What happened in a project of which nothing was ever told. */
export const nothingThere: HappenedThere = {
  hasOnlyNotes: false,
  daily: [],
  names: { names: [], groups: [] },
  lastMessage: null,
  began: null,
  hoursKeptSince: null,
  counts: 'visits',
  people: null,
  erred: [],
  versions: [],
  problems: [],
  errors: Course.sum([]),
  measured: null,
}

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

/** What somebody asked at a fact of harbour 51, and what its agent made of it. */
export const why = (
  fact: CountedInNews['fact'],
  value: number,
  acts: readonly Act[] = [],
): CountedInNews => {
  const asked = now - 9 * HOUR
  const task = acts.reduce(
    (before, act) => {
      const outcome = Task.after(before, act, now - HOUR)
      if ('refused' in outcome) throw new Error(outcome.refused)
      return outcome.task
    },
    Task.put('why', asked),
  )
  const { place, step, sentence } = problem(51)
  return {
    fact,
    value,
    asked,
    task,
    measured: null,
    about:
      'problem' in fact ? { place, step, called: null, harm: null, file: null, sentence } : null,
  }
}

const agent = 'finder-1'
const take: Act = { does: 'take', agent }

/** One of each state in which a why can be. */
export const whys = {
  waiting: why({ problem: 51, name: 'errors' }, 66),
  inHand: why({ problem: 51, name: 'rate' }, 34 / HOUR, [take]),
  asking: why({ month: 2026 * 12 + 10, name: 'came-back' }, 0.951, [
    take,
    {
      does: 'ask',
      agent,
      question: { words: 'Do the runs of a fork count?', choices: ['Yes', 'No'], pick: 1 },
    },
  ]),
  answered: why({ problem: 51, name: 'versions' }, 3, [
    take,
    { does: 'answer', agent, words: 'The cache grew by 2 GB in 1.0.3.\n\nIt is never emptied.' },
  ]),
  givenBack: why({ problem: 51, name: 'runs' }, 9, [
    take,
    { does: 'give back', agent, why: 'I may not read the logs.' },
  ]),
}

type Told = Pick<FactNow, 'users' | 'value' | 'isCounted' | 'by' | 'why' | 'history'> & {
  readonly about: AboutProblem
}

/** A fact of harbour as its project tells of it. */
export const factNow = (fact: CountedInNews['fact'], more: Partial<Told> = {}): FactNow => {
  const { place, step, sentence } = problem(51)
  const { about, ...told } = {
    about: { place, step, called: null, harm: null, file: null, sentence },
    users: 'repositories',
    value: 188,
    isCounted: true,
    by: null,
    why: null,
    history: [],
    ...more,
  } as const
  if ('fault' in fact) return { fact, about: { words: 'no room for <num>' }, ...told }
  if ('event' in fact) {
    return { fact, about: { named: 'Builds that ended badly' }, bad: null, ...told }
  }
  return 'problem' in fact ? { fact, about, ...told } : { fact, about: null, ...told }
}

export const askedWhys: News['whys'] = {
  asking: { all: 1, first: [whys.asking] },
  answered: { all: 1, first: [whys.answered] },
  'in hand': { all: 1, first: [whys.inHand] },
  waiting: { all: 2, first: [whys.waiting, whys.givenBack] },
}

export const asked = answer(
  'harbour',
  {},
  {
    users: 'repositories',
    whys: askedWhys,
  },
)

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
        sentence: { words: 'too many requests: [registry]', owner: 'project' },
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
        rate: rateOf(120, DAY),
        hours: hoursOf({ 12: 120 }),
      }),
    ],
    proven: [
      problem(42, {
        sentence: { words: 'x', owner: 'project', means: 'The licence file is written again.' },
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
    users: 'repositories',
    pulse: pulseOf(
      { counts: 'repositories', each: [9655, 8204], lately: null },
      { ran: 400, errors: { 18: 64, 19: 40, 20: 32, 21: 21, 22: 12, 23: 18 } },
    ),
  },
)

export const tram = answer(
  'tram',
  {
    back: [
      problem(49, {
        sentence: { words: 'cannot read parentNode of null', owner: 'project' },
        standing: { state: 'back', expected: 6.1, came: 6 },
        task: repairedIn('2.31.0'),
        rate: rateOf(6, DAY),
        hours: hoursOf({ 20: 6 }),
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
    pulse: pulseOf(
      {
        counts: 'visitors',
        each: [204, 311, 96],
        lately: { now: 311, before: 204, isWorkedOut: true },
      },
      { mended: { 14: 4, 15: 2 } },
    ),
  },
)

export const ferry = answer('ferry', {})
