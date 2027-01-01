import type { FoundHere } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FindPage, type FindAsked, type FoundIn } from './find-page.ts'
import { clock, NONE, now, problem, rateOf } from './night.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const foundIn = (project: string, found: Partial<FoundHere> = {}): FoundIn => ({
  project,
  found: {
    lastMessage: now - 2000,
    problems: NONE,
    pages: NONE,
    events: NONE,
    measurements: NONE,
    notes: NONE,
    since: null,
    ...found,
  },
})

/** What somebody wrote so many minutes ago. */
const wrote = (key: string, kind: 'lesson' | null = null) => ({
  key,
  at: now - Number(key) * 60_000,
  kind,
  title: `Note ${key}`,
  says: 'The tram kept the day.',
  agent: null,
  about: [],
})

/** A problem that brings so many errors in this time. */
const costing = (number: number, errors: number, during = HOUR) =>
  problem(number, { rate: rateOf(errors, during) })

const happened = (count: number, ...event: [string, string, string]) => ({
  far: 0,
  is: 'event' as const,
  event,
  name: event.join(' '),
  count,
})

const asking = (words: string, chosen: Partial<FindAsked> = {}): FindAsked => ({
  words,
  kind: null,
  project: null,
  ...chosen,
})
const pageOf = (asked: string, ...answers: FoundIn[]) => FindPage.of(asking(asked), answers, clock)
const problemsOf = (page: FindPage) => page.problems.map((one) => `${one.project}/${one.number}`)

// docs/specs/004-interface-design/parts.md, "Find"
describe('what a project is asked for', () => {
  it.each([
    ['harbour disk', ['disk']],
    ['disk  full', ['disk', 'full']],
    ['harbour/51', ['51']],
    ['harbour/51/errors', ['51', 'errors']],
    ['Harb 51', ['51']],
    ['', []],
    [' / ', []],
  ])('is %j without its own name', (asked, words) => {
    expect(FindPage.within('harbour', asked)).toEqual(words)
  })

  it.each([
    ['mona/harbour/51', ['51']],
    ['mona disk', ['disk']],
    ['mon disk', ['mon', 'disk']],
    ['harb disk', ['disk']],
    ['harbour.example disk', ['disk']],
    ['har-bour disk', ['disk']],
  ])('is %j without its own name and that of its account', (asked, words) => {
    expect(FindPage.within('mona/harbour', asked)).toEqual(words)
  })
})

describe('what was found', () => {
  it('is a page, an event, a group, a timing or a measurement, each by its name', () => {
    const page = pageOf(
      'fail',
      foundIn('harbour', {
        pages: {
          all: 2,
          first: [
            happened(1, 'visit', 'page', '/how-it-fails/'),
            { ...happened(4, 'visit', 'page', '/100%/'), name: 'Failures' },
          ],
        },
        events: {
          all: 4,
          first: [
            { ...happened(3, 'build', 'end', 'badly'), name: 'a build failed' },
            happened(2, 'build', 'end', 'failed'),
            { is: 'group', name: 'Why builds failed', count: 9, far: 2 },
            { is: 'timing', name: 'A failure', count: 1, far: 2 },
          ],
        },
      }),
    )

    expect(
      [...page.pages, ...page.events].map((one) => [
        one.is,
        one.name,
        one.words,
        Wording.text(one.says),
      ]),
    ).toEqual([
      ['page', 'Failures', '/100%/', '4 visits in 30 days'],
      ['page', 'How it fails', '/how-it-fails/', '1 visit in 30 days'],
      ['event', 'A build failed', 'build end badly', '3 times in 30 days'],
      ['event', 'Build end failed', null, '2 times in 30 days'],
      ['group', 'Why builds failed', null, '9 times in 30 days'],
      ['timing', 'A failure', null, '1 time in 30 days'],
    ])
    expect(page.events[2]?.at).toBe('harbour/happened/Why%20builds%20failed')
  })

  it('is told since the first day that is known, where that is less than 30 days ago', () => {
    const events = { all: 1, first: [happened(3, 'a', 'b', 'c')] }
    const saysOf = (daysAgo: number) =>
      pageOf('c', foundIn('tram', { events, since: now - daysAgo * 24 * HOUR })).events.map(
        ({ says }) => Wording.text(says),
      )

    expect(saysOf(2)).toEqual(['3 times since 24 December'])
    expect(saysOf(30)).toEqual(['3 times in 30 days'])
  })

  it('stands by how near its name is, and then by how often it came', () => {
    const [near, often] = [
      { ...happened(1, 'a', 'b', 'near'), far: 0 },
      { ...happened(99, 'a', 'b', 'often'), far: 3 },
    ]
    const page = pageOf(
      'x',
      foundIn('harbour', { events: { all: 1, first: [often] } }),
      foundIn('tram', { events: { all: 1, first: [near] } }),
    )

    expect(page.events.map(({ project }) => project)).toEqual(['tram', 'harbour'])
  })

  it('is told to an agent by the address of each, with how to have more of one kind', () => {
    const page = pageOf(
      'harbour end',
      foundIn('harbour', {
        problems: { all: 9, first: [problem(51)] },
        events: { all: 1, first: [{ ...happened(1193, 'build', 'end', 'badly'), name: 'Broken' }] },
      }),
      foundIn('tram'),
    )

    expect(PageText.ofFound(page)).toBe(`# 1 project, 9 problems and 1 event have "harbour end".

- harbour: The last message came 2 seconds ago.
- harbour/51: Downloads run out of disk while they unpack.
  - stands: It waits for you.
  - counted: 188 errors since 03:12, none of them in the last 24 hours.
- harbour/happened/build/end/badly: Broken (build end badly), 1,193 times in 30 days.
- 8 more problems: add &kind=problems
`)
  })

  it('stands by what waiting costs in all projects, but for the one with that very number', () => {
    const answers = [
      foundIn('harbour', { problems: { all: 2, first: [costing(1, 9), costing(51, 1)] } }),
      foundIn('tram', { problems: { all: 1, first: [costing(7, 6, HOUR / 2)] } }),
    ]

    expect(problemsOf(pageOf('disk', ...answers))).toEqual(['tram/7', 'harbour/1', 'harbour/51'])
    expect(problemsOf(pageOf('51', ...answers))).toEqual(['harbour/51', 'tram/7', 'harbour/1'])
  })

  it('stands first where somebody has to say something now', () => {
    const quiet = problem(1, { rate: { ...rateOf(9, HOUR), goesOn: false } })
    const now51 = problem(51, { rate: { ...rateOf(1, HOUR), goesOn: true } })
    const counted = problem(3, { rate: rateOf(99, HOUR), standing: { state: 'only counted' } })
    const answers = [foundIn('harbour', { problems: { all: 3, first: [counted, quiet, now51] } })]
    const page = pageOf('disk', ...answers)

    expect(problemsOf(page)).toEqual(['harbour/51', 'harbour/1', 'harbour/3'])
    expect(page.problems.slice(0, 2).map(({ presses }) => presses)).toEqual([true, false])
  })

  it('has the problem of that very number before anything else', () => {
    const one = foundIn('harbour', {
      problems: { all: 1, first: [problem(51)] },
      events: { all: 1, first: [happened(1, 'a', 'b', '51')] },
    })

    expect(pageOf('51', one).kinds.map(({ kind }) => kind)).toEqual(['problems', 'events'])
    expect(pageOf('disk', one).kinds.map(({ kind }) => kind)).toEqual(['problems', 'events'])
    expect(pageOf('5', foundIn('tram', one.found ?? {})).kinds[0]?.kind).toBe('problems')
  })

  it('is one kind of one project for whoever chose them, and more of it', () => {
    const first = Array.from({ length: 30 }, () => happened(6, 'page', 'open', 'map'))
    const answers = [
      foundIn('harbour', { events: { all: 40, first }, problems: { all: 1, first: [problem(1)] } }),
      foundIn('tram', { events: { all: 40, first } }),
    ]
    const chosen = asking('map', { kind: 'events', project: 'tram' })
    const page = FindPage.of(chosen, answers, clock)

    expect(pageOf('map', ...answers).events).toHaveLength(5)
    expect(page.events.map(({ project }) => project)).toEqual(
      Array.from({ length: 24 }, () => 'tram'),
    )
    expect([page.problems, page.within, page.kinds]).toEqual([
      [],
      ['harbour', 'tram'],
      [{ kind: 'events', all: 40 }],
    ])
  })

  it('is every project while nothing is asked for, and no more', () => {
    const page = pageOf(
      ' ',
      foundIn('harbour', { problems: { all: 1, first: [problem(51)] } }),
      foundIn('tram', { lastMessage: null }),
    )

    expect(Wording.text(page.says)).toBe('Find a project, a page or a problem.')
    expect(page.projects.map((one) => `${one.project}: ${Wording.text(one.says)}`)).toEqual([
      'harbour: The last message came 2 seconds ago.',
      'tram: It waits for its first message.',
    ])
    expect([page.problems, page.events]).toEqual([[], []])
  })

  it('is a project without all of its problems once its name is all that was written', () => {
    const its = { problems: { all: 2, first: [problem(51), problem(3)] } }
    const answers = [foundIn('mona/harbour', its), foundIn('mona/tram', its)]

    const page = FindPage.of(asking('harbour.example'), answers, clock)
    expect(Wording.text(page.says)).toBe('1 project and 2 problems have "harbour.example".')
    expect(problemsOf(page)).toEqual(['mona/tram/51', 'mona/tram/3'])

    expect(page.projects.map(({ ways }) => ways)).toEqual([
      [
        { name: 'What happened', to: '/mona/harbour/happened' },
        { name: 'What is measured', to: '/mona/harbour/measured' },
        { name: '2 problems', to: '/?find=harbour.example&kind=problems&in=mona%2Fharbour' },
      ],
    ])
    expect(FindPage.of(asking('tram'), [foundIn('tram')], clock).projects[0]?.ways).toHaveLength(2)
    expect(FindPage.of(asking('harbour disk'), answers, clock).projects[0]?.ways).toEqual([])

    const ofAccount = FindPage.of(asking('mona'), answers, clock)
    expect(Wording.text(ofAccount.says)).toBe('2 projects have "mona" in their names.')
    expect(ofAccount.problems).toEqual([])

    const chosen = FindPage.of(asking('mona', { kind: 'problems' }), answers, clock)
    expect(problemsOf(chosen)).toHaveLength(4)
  })

  it('is a note as well, the last one first, with its kind and its day', () => {
    const page = pageOf(
      'tram',
      foundIn('harbour', { notes: { all: 7, first: [wrote('9', 'lesson')] } }),
      foundIn('ferry', { notes: { all: 1, first: [wrote('2')] } }),
    )
    expect(Wording.text(page.says)).toBe('8 notes have "tram".')
    expect(page.notes.map(({ name, says }) => [name, Wording.text(says)])).toEqual([
      ['Note 2', '26 December'],
      ['Note 9', 'Lesson, 26 December'],
    ])
    expect(PageText.ofFound(page)).toContain('- 6 more notes: add &kind=notes')
  })

  it('says so when it is nothing, and which project has nearly that name', () => {
    expect(PageText.ofFound(pageOf(' disk ', { project: 'tram', found: null }))).toBe(
      '# Nothing has "disk" in it.\n\n- Tram did not answer, so it may have more.\n',
    )
    expect(PageText.ofFound(pageOf('harbor', foundIn('mona/harbour')))).toBe(
      '# Nothing has "harbor" in it.\n\nDid you mean:\n\n- mona/harbour: The last message came 2 seconds ago.\n',
    )
    expect(Wording.text(pageOf('tram', foundIn('tram')).says)).toBe(
      '1 project has "tram" in its name.',
    )
  })

  it('offers nothing to decide, for that is on the page of a problem', () => {
    const [found] = pageOf(
      '51',
      foundIn('harbour', { problems: { all: 1, first: [problem(51)] } }),
    ).problems

    expect(found).not.toHaveProperty('choices')
  })
})
