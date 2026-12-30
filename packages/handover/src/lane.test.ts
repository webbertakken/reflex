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

// docs/specs/004-interface-design/pages.md, "The lanes"
describe('the health of a project', () => {
  it.each<[string, Answer]>([
    ['No answer', { project: 'tram', news: null }],
    ['Failing', answer('tram', { new: [goesOn] })],
    ['Failing', answer('tram', { back: [goesOn] })],
    ['Failing', answer('tram', { asking: [goesOn] })],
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
  it.each<[string, Answer]>([
    ['Nothing of it is counted here.', { project: 'tram', news: null }],
    [
      'Downloads run out of disk while they unpack. It came 30 times in 24 hours, and about 5 more errors come an hour.',
      answer('tram', { new: [goesOn] }),
    ],
    [
      'Downloads run out of disk while they unpack. It came 3 times in 24 hours, and about 1 more error comes an hour.',
      answer('tram', { new: [coming({ 23: 3 }, { errors: 6 })] }),
    ],
    [
      'Downloads run out of disk while they unpack. It came once in 24 hours.',
      answer('tram', { new: [once] }),
    ],
    [
      "Can't load [file]. It came twice in 24 hours.",
      answer('tram', {
        new: [coming({ 3: 2 }, {}, { sentence: { words: "can't load [file]", owner: 'project' } })],
      }),
    ],
    ['The last message came 1 day ago.', silent],
    ['No message came yet.', answer('quay', {}, { ...silent.news, lastMessage: null })],
    ['Five of 38 measurements are over budget.', answer('tram', {}, { measured })],
    ['No error in 24 hours.', answer('tram', {})],
    [
      '7 errors in 24 hours, all looked after.',
      answer('tram', {}, { pulse: pulseOf({}, { errors: { 3: 7 } }) }),
    ],
    ['An agent works on one problem.', answer('tram', { 'in hand': [once] })],
    [
      'Two wait for an agent, one repair held, and two repairs are watched.',
      answer('tram', { waiting: [once, once], proven: [once], repaired: [once, once] }),
    ],
    [
      'One waits for an agent, two repairs held, and one repair is watched.',
      answer('tram', { waiting: [once], proven: [once, once], repaired: [once] }),
    ],
  ])('says %j', (says, one) => {
    expect(saysOf(one)).toBe(says)
  })

  it('names what goes on before what came more often, and stopped', () => {
    const stopped = coming({ 2: 900 }, { silentFor: 5 * HOUR }, { sentence: null })

    expect(saysOf(answer('tram', { new: [stopped, goesOn], back: [once] }))).toBe(
      'Downloads run out of disk while they unpack. It came 30 times in 24 hours, and about 5 more errors come an hour. Two other problems came as well.',
    )
    expect(saysOf(answer('tram', { new: [once], asking: [stopped] }))).toMatch(
      /^Something went wrong in the step "unpack"\. It came 900 times in 24 hours\. One other problem came/,
    )
  })

  it('says beside what fails that an agent works on it', () => {
    expect(saysOf(answer('tram', { 'in hand': [{ ...goesOn, task: inHand() }] }))).toMatch(
      /5 more errors come an hour\. An agent works on one problem\.$/,
    )
  })
})

const vitalOf = (vital: Partial<Vital>) =>
  laneOf(answer('tram', {}, { pulse: pulseOf(vital) })).vital

describe('the number that a project is there for', () => {
  it.each<[string, Partial<Vital>]>([
    ['96 visitors today, 311 yesterday', { counts: 'visitors', each: [204, 311, 96] }],
    [
      '1,861 turns today, 25 % more than yesterday, up',
      { counts: { group: 'Turns' }, each: [1520, 1861], byNow: 1490 },
    ],
    [
      '50 turns today, 50 % less than yesterday, down',
      { counts: { group: 'Turns' }, each: [300, 50], byNow: 100 },
    ],
    [
      '300 turns today, 3 times yesterday, up',
      { counts: { group: 'Turns' }, each: [400, 300], byNow: 100 },
    ],
    [
      '104 turns today, as many as yesterday',
      { counts: { group: 'Turns' }, each: [300, 104], byNow: 100 },
    ],
    [
      '8,204 repositories this month, 9,655 last month',
      { counts: 'repositories', each: [9655, 8204] },
    ],
    // Of so few their counts say more than a share, and so does the whole day beside nothing.
    ['5 turns today, 12 yesterday', { counts: { group: 'Turns' }, each: [12, 5], byNow: 4 }],
    ['0 turns today, 400 yesterday', { counts: { group: 'Turns' }, each: [400, 0], byNow: 90 }],
    ['60 turns today, 400 yesterday', { counts: { group: 'Turns' }, each: [400, 60], byNow: 0 }],
    [
      '50 turns today, as many as yesterday',
      { counts: { group: 'Turns' }, each: [80, 50], byNow: 50 },
    ],
    ['9 visits today', { each: [9] }],
    ['1 visit today', { each: [1] }],
    ['1 repository this month', { counts: 'repositories', each: [1] }],
    ['1 routine today', { counts: { group: 'Routines' }, each: [1] }],
    ['1 searches today', { counts: { group: 'Searches' }, each: [1] }],
  ])('is %s', (told, vital) => {
    const { count, of, before, to } = vitalOf(vital) ?? {}

    expect([`${count} ${of}`, before, to].filter((part) => part !== null).join(', ')).toBe(told)
  })

  it('is not known where there were too many to tell', () => {
    expect(vitalOf({ counts: 'repositories', each: [9655, null] })).toBeNull()
    expect(vitalOf({ counts: 'repositories', each: [null, 7] })?.before).toBeNull()
  })

  it('is not known of a project that did not answer', () => {
    expect(Lane.of('tram', null, clock)).toMatchObject({ vital: null, beat: null })
  })
})

describe('the last 24 hours', () => {
  it('are told by the hours in which it ran, and in which errors came', () => {
    const { beat } = laneOf(
      answer('tram', {}, { pulse: { ...pulseOf({}, { errors: { 3: 9, 7: 1 } }), ran: [4, 0, 2] } }),
    )

    expect(beat?.ran).toEqual([4, 0, 2])
    expect(Wording.text(beat?.says ?? [])).toBe('Errors came in 2 of 24 hours, and it ran in 2.')
    expect(Wording.text(laneOf(answer('tram', {})).beat?.says ?? [])).toBe('Ran in all 24 hours.')
  })
})

const named: Readonly<Record<Health, (project: string) => Answer>> = {
  failing: (project) => answer(project, { new: [goesOn] }),
  'no answer': (project) => ({ project, news: null }),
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
    ['tram did not answer.', [named['no answer']('tram'), named['had errors']('ferry')]],
    ['tram is failing.', [named['no answer']('ferry'), named.failing('tram')]],
    ['a, b and c are failing.', ['a', 'b', 'c'].map(named.failing)],
    ['Four projects are failing.', ['a', 'b', 'c', 'd'].map(named.failing)],
  ])('are told together: %s', (says, all) => {
    expect(togetherOf(...all)).toBe(says)
  })
})
