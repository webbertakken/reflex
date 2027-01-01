import { Course } from '@reflex/counting'
import type { EventByDay, HappenedThere, ProblemInNews } from '@reflex/ledger'
import type { EventNames } from '@reflex/messages'
import { Clock } from './clock.ts'
import { problem } from './night.ts'

// What happened in a made-up project, for the tests of whatever tells of it.

export const now = Date.parse('2026-11-26T14:20Z')
export const clock = Clock.at(now, 'UTC')
export const today = Math.floor(now / 86_400_000)
export const at = (moment: string) => Date.parse(`${moment}Z`)

const evenly = (many: number, count: number) =>
  Array.from(
    { length: many },
    (_, nth) => Math.floor(((nth + 1) * count) / many) - Math.floor((nth * count) / many),
  )

/** The 48 hours until now, evenly: today's, and half of each day before it on either side of this hour. */
const hoursOf = (since: number, yesterday: number, before: number): readonly number[] => {
  return [
    0,
    ...evenly(9, before),
    ...evenly(15, yesterday),
    ...evenly(9, yesterday),
    ...evenly(15, since),
  ]
}

/** So many on each of the last 60 days, of which these are the last, and half of a day until this hour. */
export const course = (before: number, ...last: readonly number[]): Course => {
  const days = [...Array.from({ length: Course.days - last.length }, () => before), ...last]
  const half = (ago: number) => Number(days.at(-1 - ago)) / 2
  return {
    days,
    untilHour: { 0: Number(days.at(-1)), 1: half(1), 7: half(7), 30: half(30) },
    hours: hoursOf(Number(days.at(-1)), half(1), half(2)),
    year: [days.reduce((sum, count) => sum + count, 0)],
  }
}

/** So many in each of the last hours, of which the running one from 14:00 on is the last, and nothing before those. */
export const hourly = (...last: readonly number[]): Course => {
  const hours = [...Array.from({ length: Course.hours + 1 - last.length }, () => 0), ...last]
  const sum = (from: number, to?: number) =>
    hours.slice(from, to).reduce((all, count) => all + count, 0)
  return {
    ...course(0, sum(0, -39), sum(-39, -15), sum(-15)),
    hours,
  }
}

const NOTHING = course(0)

export const event = (
  words: EventByDay['event'],
  person: Course,
  pipeline = NOTHING,
  agent = NOTHING,
  knownSince: number | null = null,
): EventByDay => ({
  event: words,
  by: { person, pipeline, agent },
  knownSince,
  leftAt: null,
})

export const asleep = event(['send', 'fail', 'asleep'], course(4, 40, 42, 44, 21))
export const lost = event(['send', 'fail', 'lost'], course(10, 5))
export const sent = event(['send', 'start'], course(100, 50), course(20, 10), course(2, 1))
export const opened = event(['link', 'open'], course(20, 60, 62, 58, 60, 61, 30))
export const asked = event(['status', 'ask'], course(10, 90, 95, 45))

/** Problems whose first error came at these moments, each with a number of its own from 37 on. */
const problemOf = (number: number, first: number): HappenedThere['problems'][number] => ({
  number,
  place: 'machine',
  step: 'send',
  called: null,
  harm: null,
  file: null,
  sentence: {
    words: 'no answer from [machine]',
    owner: 'project',
    means: 'The other machine does not answer.',
  },
  first,
})

/**
 * What came of one of those problems, by its number: so many errors, in one of so many runs. One
 * that has its repair is not open any more.
 */
export const erredAt = (
  number: number,
  came: Course,
  {
    isMended = false,
    errors = 3,
    runs = 900,
    pages = [],
    ...about
  }: Omit<Partial<ProblemInNews>, 'pages'> & {
    readonly isMended?: boolean
    readonly runs?: number
    readonly pages?: readonly string[]
  } = {},
): HappenedThere['erred'][number] => {
  const { first, ...its } = problemOf(number, at('2026-11-23T10:00'))
  const open = problem(number, {
    ...its,
    first,
    errors,
    versions: [{ version: { name: '2.8.0', cameOut: first }, errors, runs }],
    ...about,
  })
  return { ...its, pages, came, open: isMended ? null : open }
}

export const problemsAt = (...moments: readonly string[]): HappenedThere['problems'] =>
  moments.map((moment, nth) => problemOf(37 + nth, at(moment)))

const weeks = (many: number, ends: readonly number[] = []): readonly number[] => [
  ...Array.from({ length: Course.weeks - ends.length }, () => many),
  ...ends,
]

/** What persons did in each of 52 weeks, of which these are the last. */
export const inWeeks = (
  { by, ...its }: EventByDay,
  before: number,
  ...last: readonly number[]
): EventByDay => {
  return {
    ...its,
    by: {
      person: { ...by.person, year: weeks(before, last) },
      pipeline: { ...NOTHING, year: weeks(0) },
      agent: { ...NOTHING, year: weeks(0) },
    },
  }
}

export const names: EventNames = {
  names: [
    { events: [['send', 'fail']], name: 'Sends that failed', means: 'A send failed.', more: 'bad' },
    {
      events: [asleep.event],
      name: 'the receiver was asleep',
      means: 'The other machine did not wake up.',
    },
    { events: [sent.event], name: 'Files sent', means: 'A file was sent.', more: 'good' },
    { events: [opened.event], name: 'Links opened', means: 'A link was opened.', more: 'good' },
  ],
  groups: [
    {
      name: 'Sending',
      means: 'Does it arrive?',
      holds: ['Files sent', 'Sends that failed', 'the receiver was asleep'],
      total: ['Files sent'],
    },
  ],
}

export const versions = [
  { name: '2.7.0', cameOut: at('2026-11-01T10:00') },
  { name: '2.8.0', cameOut: at('2026-11-23T09:00') },
]

const beganOn = (since: number | null = today - 90): number | null =>
  since === null ? null : since * 86_400_000

/** What is otherwise there than usual, and on which day it began. */
export type ThereGiven = Partial<HappenedThere> & { readonly since?: number | null }

/** All of it, as the ledger hands it over. */
export const thereWith = ({ since, ...there }: ThereGiven = {}): HappenedThere => ({
  daily: [sent, asleep, lost, opened, asked],
  names,
  lastMessage: now - 120_000,
  began: beganOn(since),
  hoursKeptSince: null,
  counts: 'visits',
  people: null,
  erred: [],
  versions,
  problems: [],
  errors: course(0),
  measured: null,
  hasOnlyNotes: false,
  ...there,
})

const RANGES = [500, 1000, 4000, undefined] as const

/** How long something took, by how often it fell into each of four ranges on each of the last days. */
export const taken = (
  name: string,
  each: readonly [Course, Course, Course, Course],
): readonly EventByDay[] => each.map((its, nth) => event([name, 'took', `range ${nth}`], its))

export const timing = (name: string, more: object = {}) => ({
  name,
  means: `${name}, from the press on.`,
  unit: 'ms' as const,
  good: 1000,
  poor: 4000,
  ranges: RANGES.map((upTo, nth) => ({
    events: [[name, 'took', `range ${nth}`] as const],
    ...(upTo !== undefined && { upTo }),
  })),
  ...more,
})

/** Three of four took at most 750 ms, until they took 4 seconds from three days ago on. */
export const slower = taken('Opening a file', [
  course(10, 2, 2, 2),
  course(10, 6, 6, 6),
  course(0, 12, 12, 12),
  course(0),
])
