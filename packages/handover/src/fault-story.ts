import type { FaultSeen, LogLineShown } from '@reflex/ledger'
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
  counted: {
    strip: Array.from({ length: 96 }, () => none),
    levels: { ...none, error: 4 },
    sources: [{ name: 'harbour-api', isLasting: false, came: 4 }],
    notKept: [],
    open: 1,
    lastLine: now,
    oldestDay: null,
  },
  around: null,
  lookedInto: null,
  code: { folders: [], editor: 'vscode', around: [] },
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
      projects: [{ name: 'mona/harbour', open: 1 }],
      list: 'errors',
      asked,
      time: LinesTime.of(asked, now),
      query: [...new URLSearchParams(query)],
      clock: Clock.at(now, 'UTC'),
    },
    { ...faultSeen, ...seen },
    { which: { is: 'latest' }, around: null, earlier: 25, later: 25, query: [], ...looked },
  )
}
