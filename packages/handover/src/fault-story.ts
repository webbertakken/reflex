import type { FaultSeen, FaultShown, LogLineShown } from '@reflex/ledger'
import type { Task } from '@reflex/tasks'
import { Clock } from './clock.ts'
import { FaultPage } from './fault-page.ts'
import { LinesTime, type LineLookedAt } from './lines-asked.ts'

// One fault as its page shows it, for the tests of the page and of its text.

const HOUR = 3_600_000
const now = Date.parse('2026-12-26T10:00:00Z')

export const lineSeen: LogLineShown = {
  number: 500,
  at: now - HOUR + 123,
  level: 'error',
  from: 'harbour-api',
  fault: 7,
  part: 'berths',
  fields: { ships: 3, quay: 'north' },
  fieldsAt: 23,
  line: '[berths] no room for 3 {"ships":3,"quay":"north"}\n  at moor (src/berths.ts:41:7)',
}

const none = { debug: 0, info: 0, warn: 0, error: 0 }

export const faultSeen: FaultSeen = {
  fault: {
    number: 7,
    problem: null,
    looked: null,
    words: 'no room for <num>',
    row: 'no room for 3',
    arose: 'berths.ts:41 in moor',
    level: 'error',
    state: 'new',
    first: now - 5 * HOUR,
    last: now - HOUR,
    all: 2434,
    times: 4,
    course: [0, 1, 3, 0],
    sources: [
      { name: 'harbour-api', came: 3 },
      { name: 'jobs', came: 1 },
    ],
    levels: { ...none, error: 4 },
  },
  line: lineSeen,
  nth: 14,
  kept: 2434,
  parts: [
    { name: 'berths', came: 1 },
    { name: null, came: 1 },
  ],
  partsOf: 2,
  around: { number: 500, lines: [lineSeen] },
  lookedInto: null,
  code: { folders: [], editor: 'vscode', around: [] },
}

const lookedAs = (looked: FaultShown['looked'], task: Task, value = 2434): Partial<FaultSeen> => {
  const fact = { fault: faultSeen.fault.number, name: 'lines' } as const
  return {
    fault: { ...faultSeen.fault, looked },
    lookedInto: {
      fact,
      about: { words: faultSeen.fault.words },
      by: null,
      users: 'visits',
      value,
      isCounted: true,
      why: { fact, value, asked: now - HOUR, measured: null, task },
      history: [{ at: now - HOUR, did: { does: 'put', byItself: false } }],
    },
  }
}

const question = { words: 'Off the map, or grey?', choices: ['Off the map', 'Grey'], pick: 1 }
const taken = {
  asks: 'why',
  state: 'in hand',
  agent: 'Ada',
  since: now - HOUR,
  lastSign: now - HOUR,
} as const

/** The same fault once somebody asked an agent to look into it. */
export const lookedInto = {
  waiting: lookedAs('waiting', { asks: 'why', state: 'waiting', since: now - HOUR }),
  givenBack: lookedAs('waiting', {
    asks: 'why',
    state: 'waiting',
    since: now - HOUR,
    givenBack: { agent: 'Ada', why: 'No key to the quay.' },
  }),
  asking: lookedAs('asking', {
    ...taken,
    question: { ...question, at: now - HOUR, chosen: null },
  }),
  answered: lookedAs('answered', {
    asks: 'why',
    state: 'answered',
    agent: 'Ada',
    at: now - HOUR,
    answer: 'The quay is shut.',
  }),
}

export const faultPageOf = (
  seen: Partial<FaultSeen> = {},
  query = '',
  looked: Partial<LineLookedAt> = {},
): FaultPage => {
  const asked = {
    within: null,
    since: null,
    until: null,
    levels: [],
    from: [],
    notFrom: [],
    words: null,
  }
  return FaultPage.of(
    {
      project: 'mona/harbour',
      asked,
      time: LinesTime.of(asked, now),
      query: [...new URLSearchParams(query)],
      clock: Clock.at(now, 'UTC'),
    },
    { ...faultSeen, ...seen },
    { which: { is: 'latest' }, around: 'same', earlier: 10, later: 10, query: [], ...looked },
  )
}
