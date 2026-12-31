import type { ReportLookedAt, ReportWhole } from '@reflex/ledger'
import { now } from './night.ts'

// A report as its makers see it, and an answer to it, for the tests of the page and of its text.

const HOUR = 3_600_000

export const report: ReportWhole = {
  number: 12,
  id: 'report-12',
  kind: 'bug',
  title: 'The timetable jumps back to today',
  details: null,
  reporter: { id: 'u_81f2', name: 'Ada', kind: 'account' },
  version: null,
  page: null,
  context: [],
  errors: [],
  at: now - HOUR,
  changed: now,
  stands: 'received',
  isSettled: false,
  points: 0,
  picture: null,
  answers: [],
  task: null,
  isLeft: false,
  joined: null,
}

export const answer: ReportWhole['answers'][number] = {
  nth: 1,
  at: now,
  out: now,
  words: 'It now stays on the day you chose.',
  version: '1.4.3',
  points: 1,
  stars: null,
  undone: null,
  hasPicture: false,
}

const question = {
  words: 'Which day?',
  choices: ['Today', 'Theirs'],
  pick: 1,
  at: now,
  chosen: null,
}

/** Its task once an agent has it, and once that asks something. */
export const taken = {
  asks: 'report',
  state: 'in hand',
  agent: 'mender-1',
  since: now - HOUR,
  lastSign: now,
  question: null,
} as const
export const asking = { ...taken, question }

/** A report as whoever looks at it sees all of it. */
export const lookedAt = (
  more: Partial<ReportWhole> = {},
  its: Partial<Omit<ReportLookedAt, 'report'>> = {},
): ReportLookedAt => ({
  report: { ...report, ...more },
  history: [],
  newest: null,
  others: [],
  mayGoWith: null,
  ...its,
})
