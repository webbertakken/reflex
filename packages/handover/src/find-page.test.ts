import type { FoundHere } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FindPage, type FoundIn } from './find-page.ts'
import { clock, NONE, now, problem } from './night.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const foundIn = (project: string, found: Partial<FoundHere> = {}): FoundIn => ({
  project,
  found: { lastMessage: now - 2000, problems: NONE, events: NONE, measurements: NONE, ...found },
})

/** A problem that brings so many errors in this time. */
const costing = (number: number, errors: number, during = HOUR) =>
  problem(number, { rate: { errors, during, silentFor: 0 } })

const happened = (count: number, ...event: [string, string, string]) => ({
  is: 'event' as const,
  event,
  name: event.join(' '),
  count,
})

const pageOf = (asked: string, ...answers: FoundIn[]) => FindPage.of(asked, answers, clock)
const problemsOf = (page: FindPage) => page.problems.map((one) => `${one.project}/${one.number}`)

/** Eight events that each happened so often. */
const eight = (count: number) =>
  Array.from({ length: 8 }, () => happened(count, 'page', 'open', 'map'))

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
  ])('is %j without its own name and that of its account', (asked, words) => {
    expect(FindPage.within('mona/harbour', asked)).toEqual(words)
  })
})

describe('what was found', () => {
  it('is an event by the name that its makers gave it, with its words beside that', () => {
    const badly = { ...happened(3, 'build', 'end', 'badly'), name: 'a build failed' }
    const { events } = pageOf('failed', foundIn('harbour', { events: { all: 1, first: [badly] } }))

    expect(events.map(({ name, says }) => [name, Wording.text(says)])).toEqual([
      ['A build failed', 'build end badly: 3 times in the last 30 days.'],
    ])
  })

  it('is a group or a timing by its name, which has a page as well', () => {
    const first = [
      { is: 'group' as const, name: 'Why builds failed', count: 9 },
      { is: 'timing' as const, name: 'A build', count: 1 },
    ]
    const { events } = pageOf('build', foundIn('harbour', { events: { all: 2, first } }))

    expect(events.map(({ at, name, says }) => [at, name, Wording.text(says)])).toEqual([
      [
        'harbour/happened/Why%20builds%20failed',
        'Why builds failed',
        'A group: 9 times in the last 30 days.',
      ],
      ['harbour/happened/A%20build', 'A build', 'A timing: 1 time in the last 30 days.'],
    ])
  })

  it('is told to an agent by the address of each, projects first and events last', () => {
    const page = pageOf(
      'harbour end',
      foundIn('harbour', {
        problems: { all: 9, first: [problem(51)] },
        events: { all: 1, first: [happened(1193, 'build', 'end', 'badly')] },
      }),
      foundIn('tram'),
    )

    expect(PageText.ofFound(page)).toBe(`# 11 found for "harbour end".

- harbour: The last message came 2 seconds ago.
- harbour/51: Downloads run out of disk while they unpack.
  - stands: It waits for you.
- harbour/happened/build/end/badly: build end badly. It happened 1,193 times in the last 30 days.
- 8 more. Another word makes them fewer.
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

  it('has room for eight problems and eight found, the most frequent of them', () => {
    const problems = Array.from({ length: 8 }, (_, nth) => problem(nth + 1))
    const page = pageOf(
      'open',
      foundIn('harbour', { events: { all: 8, first: eight(5) } }),
      foundIn('tram', {
        problems: { all: 8, first: problems },
        events: { all: 8, first: eight(6) },
      }),
      foundIn('ferry', { problems: { all: 8, first: problems } }),
    )

    expect([page.problems.length, page.events.length]).toEqual([8, 8])
    expect(new Set(page.events.map(({ project }) => project))).toEqual(new Set(['tram']))
    expect(Wording.text(page.more ?? [])).toBe('16 more. Another word makes them fewer.')
  })

  it('is every project while nothing is asked for, and no more', () => {
    const { says, projects, problems, events, more } = pageOf(
      ' ',
      foundIn('harbour', { problems: { all: 1, first: [problem(51)] } }),
      foundIn('tram', { lastMessage: null }),
    )

    expect(Wording.text(says)).toBe('Find a project, a problem or an event.')
    expect(projects.map((one) => `${one.project}: ${Wording.text(one.says)}`)).toEqual([
      'harbour: The last message came 2 seconds ago.',
      'tram: No message came yet.',
    ])
    expect([problems, events, more]).toEqual([[], [], null])
  })

  it('says so when it is nothing, and names a project that did not answer', () => {
    expect(PageText.ofFound(pageOf(' disk ', { project: 'tram', found: null }))).toBe(
      '# Nothing found for "disk".\n\n- Tram did not answer, so it may have more.\n',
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
