import type { MeasuredCounts, News, ProblemInNews, Vital } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import type { Answer } from './first-page.ts'
import { Lane, type Health } from './lane.ts'
import { answer, clock, hoursOf, inHand, now, problem, pulseOf } from './night.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const laneOf = ({ project, news }: Answer) => Lane.of(project, news, clock)
const saysOf = (one: Answer) => Wording.text(laneOf(one).says)

/** A problem of which so many errors came in these hours, and of which more come at this rate. */
const coming = (
  came: Record<number, number>,
  rate: Partial<ProblemInNews['rate']> = {},
  more: Partial<ProblemInNews> = {},
) =>
  problem(1, {
    hours: hoursOf(came),
    rate: { errors: 30, during: 6 * HOUR, silentFor: 0, ...rate },
    ...more,
  })

const goesOn = coming({ 22: 10, 23: 20 })
const once = coming({ 3: 1 }, { errors: 0, during: DAY, silentFor: 19 * HOUR })
const waiting = { task: Task.put('repair', now - HOUR) }

const measured: MeasuredCounts & Pick<NonNullable<News['measured']>, 'came' | 'asking'> = {
  all: 38,
  budgets: 38,
  over: 5,
  worse: 0,
  isWorseWithin: true,
  came: 38,
  asking: { all: 0, first: [] },
}

const silent = answer('quay', {}, { pulse: pulseOf({}, { ran: 0 }), lastMessage: now - 30 * HOUR })

/** What came of what goes on, in a project that ran so often in each hour. */
const share = (came: Record<number, number>, ran: number) =>
  laneOf(answer('tram', { new: [coming(came)] }, { pulse: pulseOf({}, { ran }) })).health

const among = (ran: number, ...problems: ProblemInNews[]) =>
  answer('tram', { new: problems }, { pulse: pulseOf({}, { ran }) })

// docs/specs/004-interface-design/pages.md, "The lanes"
describe('the health of a project', () => {
  it.each<[string, Answer]>([
    ['No answer', { project: 'tram', news: null }],
    ['Failing', answer('tram', { new: [goesOn] })],
    ['Failing', answer('tram', { back: [goesOn] })],
    ['Failing', answer('tram', { asking: [goesOn] })],
    ['Has errors', answer('tram', { new: [goesOn] }, { pulse: pulseOf({}, { ran: 9000 }) })],
    ['Had errors', answer('tram', { new: [once] })],
    ['Silent', silent],
    ['Over budget', answer('quay', {}, { ...silent.news, lastMessage: null, measured })],
    ['In repair', answer('tram', { 'in hand': [once] })],
    ['In repair', answer('tram', { waiting: [once] })],
    ['Over budget', answer('tram', {}, { measured })],
    ['Well', answer('tram', {}, { measured: { ...measured, over: 0 } })],
    ['Well', answer('tram', { proven: [once], repaired: [once] })],
  ])('is %s', (word, one) => {
    expect(laneOf(one).word).toBe(word)
  })

  it.each<[string, ProblemInNews]>([
    ['fewer than three came', coming({ 23: 2 })],
    [
      'the next one is due in more than six hours',
      coming({ 2: 1, 9: 1, 23: 1 }, { during: 200 * HOUR }),
    ],
    ['chance hardly explains that none came since', coming({ 18: 30 }, { silentFor: 5 * HOUR })],
  ])('is not failing where %s', (_, one) => {
    expect(laneOf(answer('tram', { new: [one] })).health).toBe('had errors')
  })

  it('is failing from one in a hundred times on, over the day or over the last two hours', () => {
    expect(share({ 3: 12, 20: 12 }, 100)).toBe('failing')
    expect(share({ 3: 11, 20: 11 }, 100)).toBe('has errors')
    expect(share({ 22: 2, 23: 2 }, 200)).toBe('failing')
    expect(share({ 22: 1, 23: 2 }, 200)).toBe('has errors')
    // Two of 40 within these hours are no more than a slip.
    expect(share({ 3: 1, 23: 2 }, 20)).toBe('has errors')
  })

  it('is failing for as long as errors keep coming, although an agent has them', () => {
    const held = { ...goesOn, task: inHand() }

    expect(laneOf(answer('tram', { 'in hand': [held] })).health).toBe('failing')
    expect(laneOf(answer('tram', { waiting: [{ ...goesOn, ...waiting }] })).health).toBe('failing')
  })

  it('is well where the last error of what waits for a go came more than a day ago', () => {
    expect(laneOf(answer('tram', { new: [coming({})] })).health).toBe('well')
  })
})

describe('why it is so', () => {
  const failing = answer('tram', { new: [goesOn] }, { pulse: pulseOf({}, { ran: 50 }) })
  it.each<[string, Answer]>([
    ['Nothing of it is counted here.', { project: 'tram', news: null }],
    ['It goes wrong about one in 40 times, and goes on.', failing],
    ['It goes wrong nearly every time, and goes on.', among(1, goesOn)],
    ['30 errors in 24 hours, and more come.', among(0, goesOn)],
    ['It went wrong once, 19 hours ago.', among(50, once)],
    [
      'It went wrong about one in 400 times, last within the last hour.',
      among(50, once, coming({ 23: 2 })),
    ],
    [
      'It went wrong nearly every time, last within the last hour.',
      among(0.125, once, coming({ 23: 2 })),
    ],
    ['2 errors in 24 hours, the last one within the last hour.', among(0, coming({ 23: 2 }))],
    ['The last message came 1 day ago.', silent],
    ['No message came yet.', answer('quay', {}, { ...silent.news, lastMessage: null })],
    ['Five of 38 measurements are over budget.', answer('tram', {}, { measured })],
    ['No error.', answer('tram', {})],
    ['No error.', answer('tram', {}, { pulse: pulseOf({}, { mended: { 3: 7 } }) })],
    [
      'An agent works on one problem. One repair held.',
      answer('tram', { 'in hand': [once], proven: [once] }),
    ],
    [
      'Two wait for an agent. One repair held, and two repairs are watched.',
      answer('tram', { waiting: [once, once], proven: [once], repaired: [once, once] }),
    ],
    [
      'An agent works on one problem, and one waits for an agent. Two repairs held, and one repair is watched.',
      answer('tram', {
        'in hand': [once],
        waiting: [once],
        proven: [once, once],
        repaired: [once],
      }),
    ],
  ])('says %j', (says, one) => {
    expect(saysOf(one)).toBe(says)
  })

  it('goes by what still comes, and not by what came more often and stopped', () => {
    const stopped = coming({ 2: 900 }, { silentFor: 5 * HOUR })

    expect(saysOf(among(0, stopped, goesOn, once))).toBe('931 errors in 24 hours, and more come.')
    expect(saysOf(among(0, once, stopped))).toBe(
      '901 errors in 24 hours, the last one 5 hours ago.',
    )
  })

  it('says beside what fails that an agent works on it', () => {
    expect(saysOf(answer('tram', { 'in hand': [{ ...goesOn, task: inHand() }] }))).toMatch(
      /and goes on\. An agent works on one problem\.$/,
    )
  })
})

const vitalOf = (vital: Partial<Vital>) =>
  laneOf(answer('tram', {}, { pulse: pulseOf(vital) })).vital

const turns = (now24: number, before: number | null): Partial<Vital> => ({
  counts: { group: 'Turns', called: ['turn', 'turns'] },
  lately: { now: now24, before, isWorkedOut: false },
})
const called = (group: string, words: readonly [string, string] | null, came: number) => ({
  counts: { group, called: words },
  lately: { now: came, before: null, isWorkedOut: false },
})

describe('the number that a project is there for', () => {
  it.each<[string, Partial<Vital>]>([
    ['1,861 turns in 24 hours, 25 % more than the day before, up', turns(1861, 1490)],
    ['50 turns in 24 hours, 50 % less than the day before, down', turns(50, 100)],
    ['300 turns in 24 hours, 3 times the day before, up', turns(300, 100)],
    ['104 turns in 24 hours, as many as before', turns(104, 100)],
    ['50 turns in 24 hours, as many as before', turns(50, 50)],
    // Of so few their counts say more than a share, and so they do beside nothing.
    ['5 turns in 24 hours, 12 the day before', turns(5, 12)],
    ['0 turns in 24 hours, 400 the day before', turns(0, 400)],
    ['60 turns in 24 hours, 0 the day before', turns(60, 0)],
    ['1 turn in 24 hours', turns(1, null)],
    ['1 routine in 24 hours', called('Routines', null, 1)],
    ['1 searches in 24 hours', called('Searches', null, 1)],
    ['2 people in 24 hours', called('Who came', ['person', 'people'], 2)],
    [
      'about 311 visitors in 24 hours, 52 % more than the day before, up',
      { counts: 'visitors', lately: { now: 311, before: 204, isWorkedOut: true } },
    ],
    [
      'about 8,204 repositories this month, 9,655 last month',
      { counts: 'repositories', each: [9655, 8204], lately: null },
    ],
    ['about 1 repository this month', { counts: 'repositories', each: [1], lately: null }],
  ])('is %s', (told, vital) => {
    const its = vitalOf(vital)
    const said = `${its?.isAbout ? 'about ' : ''}${its?.count} ${its?.of} ${its?.when}`
    const beside = its?.before === null ? null : `${its?.before}${its?.than}`

    expect([said, beside, its?.to].filter((part) => part !== null).join(', ')).toBe(told)
  })

  it('is not known where there were too many to tell', () => {
    expect(vitalOf({ counts: 'repositories', each: [9655, null], lately: null })).toBeNull()
    expect(vitalOf({ counts: 'repositories', each: [null, 7], lately: null })?.before).toBeNull()
  })

  it('is not known of a project that did not answer', () => {
    expect(Lane.of('tram', null, clock)).toMatchObject({ vital: null, beat: null })
  })
})

describe('the last 24 hours', () => {
  it.each([
    ['Errors came in 2 of 24 hours, and it ran in all of them.', { errors: { 3: 9, 7: 1 } }],
    [
      'Errors came in 1 of 24 hours, errors of what is repaired by now came in 2, and it ran in all of them.',
      { errors: { 3: 9 }, mended: { 1: 2, 2: 2 } },
    ],
    ['Errors came in 1 of 24 hours, and it ran in 0.', { errors: { 3: 9 }, ran: 0 }],
    ['Ran in all 24 hours.', {}],
    ['Ran in 0 of 24 hours.', { ran: 0 }],
  ])('say %j', (says, hours) => {
    const { beat } = laneOf(answer('tram', {}, { pulse: pulseOf({}, hours) }))

    expect(Wording.text(beat?.says ?? [])).toBe(says)
  })
})

const named: Readonly<Record<Health, (project: string) => Answer>> = {
  failing: (project) => answer(project, { new: [goesOn] }),
  'no answer': (project) => ({ project, news: null }),
  'has errors': (project) =>
    answer(project, { new: [goesOn] }, { pulse: pulseOf({}, { ran: 9000 }) }),
  'had errors': (project) => answer(project, { new: [once] }),
  silent: (project) => ({ ...silent, project }),
  'in repair': (project) => answer(project, { 'in hand': [once] }),
  'over budget': (project) => answer(project, {}, { measured }),
  well: (project) => answer(project, {}),
}

const togetherOf = (...all: readonly Answer[]) => Wording.text(Lane.together(all.map(laneOf)))

describe('all projects', () => {
  it('stand with what is worst first, and else as they came', () => {
    const healths = Object.values(named)
    const all = [...healths, ...healths].map((project, nth) => laneOf(project(`p${nth}`)))

    expect(Lane.inOrder(all.toReversed()).map(({ project }) => project)).toEqual(
      healths.flatMap((_, nth) => [`p${nth + healths.length}`, `p${nth}`]),
    )
  })

  it.each<[string, readonly Answer[]]>([
    ['All is well.', []],
    ['All is well.', [named.well('ferry')]],
    ['No project fails.', [named.well('ferry'), named['over budget']('tram')]],
    ['tram is in repair.', [named['in repair']('tram'), named['over budget']('ferry')]],
    ['tram and ferry are in repair.', [named['in repair']('tram'), named['in repair']('ferry')]],
    ['tram is silent.', [named.silent('tram'), named['in repair']('ferry')]],
    ['tram and ferry are silent.', [named.silent('tram'), named.silent('ferry')]],
    ['tram had errors.', [named['had errors']('tram'), named.silent('ferry')]],
    ['tram has errors.', [named['has errors']('tram'), named['had errors']('ferry')]],
    ['tram and ferry have errors.', ['tram', 'ferry'].map(named['has errors'])],
    ['tram did not answer.', [named['no answer']('tram'), named['had errors']('ferry')]],
    ['tram is failing.', [named['no answer']('ferry'), named.failing('tram')]],
    ['a, b and c are failing.', ['a', 'b', 'c'].map(named.failing)],
    ['Four projects are failing.', ['a', 'b', 'c', 'd'].map(named.failing)],
  ])('are told together: %s', (says, all) => {
    expect(togetherOf(...all)).toBe(says)
  })
})
