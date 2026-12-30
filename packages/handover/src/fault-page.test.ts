import type { FaultSeen, FaultShown, FaultState, LogLineShown } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FaultPage } from './fault-page.ts'
import { faultSeen, lineSeen, faultPageOf, lookedInto } from './fault-story.ts'
import { problem } from './night.ts'

const steps = (seen: Partial<FaultSeen>, query = '') =>
  faultPageOf(seen, query).line?.steps.map(({ to }) => to)

const choices = (state: FaultState) =>
  faultPageOf({ fault: { ...faultSeen.fault, state } }).choices.map(({ name }) => name)

const pageOf = (fault: Partial<FaultShown>) =>
  faultPageOf({ fault: { ...faultSeen.fault, ...fault } })

const called = (seen: Partial<FaultSeen>) =>
  faultPageOf(seen).divided.map(({ called: name }) => name)

describe('the page of a fault', () => {
  it('says what it is, where it arose, and how often it came', () => {
    expect(faultPageOf()).toMatchObject({
      number: 7,
      level: 'error',
      state: 'New',
      problem: null,
      said: [
        { text: 'no room for ', isBlank: false },
        { text: '3', isBlank: true },
      ],
      source: '2 sources',
      arose: 'berths.ts:41 in moor',
      came: 'It came 4 times in the last 24 hours, and 2,434 times in all. The last time was 1 hour ago, the first 5 hours ago.',
      address: '/mona/harbour/errors/7',
      back: '/mona/harbour/errors?',
      here: '/mona/harbour/errors/7?',
    })
  })

  it.each([
    ['It came once, 1 hour ago.', { times: 0, all: 1 }, 1],
    [
      'It came twice in the last 24 hours. The last time was 1 hour ago, the first 5 hours ago.',
      { times: 2, all: 2 },
      2,
    ],
    [
      'It did not come in the last 24 hours, and came 9 times in all. The last time was 1 hour ago, the first 5 hours ago. 1 line of it is kept.',
      { times: 0, all: 9 },
      1,
    ],
    [
      'It came 9 times in the last 24 hours. All of them came within 3 minutes, 1 hour ago. 8 lines of it are kept.',
      { times: 9, all: 9, first: faultSeen.fault.last - 3 * 60_000 },
      8,
    ],
  ])('says how often it came, and each thing once: %s', (came, more, kept) => {
    expect(faultPageOf({ fault: { ...faultSeen.fault, ...more }, kept }).came).toBe(came)
  })

  it('names the one source that wrote it, and where it arose only where its words do not', () => {
    const sources = [{ name: 'harbour-api', came: 4 }]

    expect(pageOf({ sources })).toMatchObject({ source: 'api', arose: 'berths.ts:41 in moor' })
    expect(pageOf({ sources, arose: 'harbour-api' })).toMatchObject({ source: 'api', arose: null })
    expect(pageOf({ sources: [], words: '[berths] no room', arose: 'berths' })).toMatchObject({
      source: 'api',
      arose: null,
    })
    expect(faultPageOf({ fault: { ...faultSeen.fault, sources: [] }, line: null }).source).toBe('')
  })

  it('has a course by its time, with the most of it', () => {
    const { course } = faultPageOf()

    expect(course?.columns[2]).toEqual({
      came: 3,
      says: '10:45: 3 times',
      to: '?since=2026-12-25T10%3A45%3A00.000Z&until=2026-12-25T11%3A00%3A00.000Z',
    })
    expect(course).toMatchObject({
      most: 'At most 3 within 15 minutes',
      edges: ['10:15', '16:15', '22:15', '04:15', 'now'],
    })
  })

  it('has no columns where the sentence says each time, and no other time where it came less than 3 times', () => {
    expect(pageOf({ times: 2, all: 3 }).course).toMatchObject({ columns: [], most: null })
    expect(pageOf({ times: 3, course: [1, 1, 1] }).course).toMatchObject({ most: null })
    expect(pageOf({ times: 2, all: 2 }).course).toBeNull()
  })

  it('takes the choices that go with its state', () => {
    expect(choices('new')).toEqual(['resolve', 'ignore'])
    expect(choices('came back')).toEqual(['resolve', 'ignore'])
    expect(choices('resolved')).toEqual(['unresolve'])
    expect(choices('ignored')).toEqual(['resolve', 'unignore'])
  })

  it('is a problem where a known sentence stands in it, and has no choices then', () => {
    const page = faultPageOf({ fault: { ...faultSeen.fault, problem: problem(51) } })

    expect(page.problem).toMatchObject({ number: 51, to: '/mona/harbour/51' })
    expect(page.state).toBe('Repair it?')
    expect(page.choices).toEqual([])
    const text = FaultPage.text(page)
    expect(text).toContain(
      `It is problem 51: ${page.problem?.says} Read it at \`/mona/harbour/51\`.`,
    )
    expect(text).not.toContain('with a POST')
  })

  it('leads from one line to the others, and nowhere at each end', () => {
    expect(faultPageOf().line?.says).toBe('Line 14 of 2,434')
    expect(steps({}, 'within=7d')).toEqual([
      '?within=7d&line=first#line',
      '?within=7d&before=500#line',
      '?within=7d&after=500#line',
      '?within=7d#line',
    ])
    expect(steps({ nth: 1 })?.slice(0, 2)).toEqual([null, null])
    expect(steps({ nth: 2434 })?.slice(2)).toEqual([null, null])
    expect(faultPageOf({ nth: 1, kept: 1 }).line).toMatchObject({
      says: 'Its only line',
      steps: [],
    })
  })

  it('has what a line says, unless the words of the fault say it', () => {
    expect(pageOf({ words: '[berths] no room for <num>' }).line?.said).toBe('no room for 3')
    expect(pageOf({ words: '[berths] no room for 3' }).line?.said).toBeNull()
  })

  it('leads from what a line says to those that say it too, and to those that do not', () => {
    const read = faultPageOf({}, 'within=7d&order=most').line?.read

    expect(read?.at).toBe('26 December, 09:00:00.123')
    expect(read?.from).toEqual({
      name: 'source',
      value: 'harbour-api',
      only: '/mona/harbour/errors?within=7d&from=harbour-api',
      without: '/mona/harbour/errors?within=7d&not-from=harbour-api',
    })
    expect(read?.part?.only).toBe('/mona/harbour/logs?within=7d&field=part%3Aberths')
    expect(read?.fields).toMatchObject([
      { name: 'ships', value: '3', without: '/mona/harbour/logs?within=7d&not-field=ships%3A3' },
      { name: 'quay', value: 'north' },
    ])
  })

  it('shows how it divides between sources, parts and levels', () => {
    expect(faultPageOf().divided).toEqual([
      {
        called: 'Sources',
        between: [
          { name: 'api', came: 3, share: 75 },
          { name: 'jobs', came: 1, share: 25 },
        ],
      },
      {
        called: 'Parts of the latest 2',
        between: [
          { name: 'berths', came: 1, share: 50 },
          { name: 'without one', came: 1, share: 50 },
        ],
      },
    ])
    const levels = { ...faultSeen.fault.levels, warn: 1, error: 3 }
    expect(faultPageOf({ fault: { ...faultSeen.fault, levels } }).divided.at(-1)).toMatchObject({
      called: 'Levels',
      between: [{ name: 'error' }, { name: 'warning', share: 25 }],
    })
  })

  it('leaves out what all of its lines have, and says so of all parts where all were read', () => {
    expect(called({ parts: [{ name: 'berths', came: 4 }] })).toEqual(['Sources'])
    expect(called({ partsOf: 4 })).toEqual(['Sources', 'Parts'])
    const one = { ...faultSeen.fault, sources: [{ name: 'harbour-api', came: 4 }] }
    expect(called({ fault: one, parts: [] })).toEqual([])
  })

  it('goes on without a line that is not kept any more', () => {
    const page = faultPageOf({ line: null, around: null })

    expect([page.line, page.around]).toEqual([null, null])
    expect(FaultPage.text(page)).toContain('The line that was asked for is not kept any more.')
    expect(FaultPage.text(page)).not.toContain('## The lines around it')
  })
})

const line = (number: number, says = `line ${number}`): LogLineShown => ({
  ...lineSeen,
  number,
  line: says,
})

const tellsOf = (seen: Partial<FaultSeen>) => {
  const { state, investigation, choices: some } = faultPageOf(seen)
  return [state, investigation?.tells, some.map(({ says }) => says)]
}

const stateOf = (state: FaultState, looked: FaultShown['looked']) => pageOf({ state, looked }).state

describe('a fault that an agent looks into', () => {
  it('says who asks or answers, and is asked for once at a time', () => {
    const rest = ['Resolve', 'Ignore']

    expect(tellsOf(lookedInto.waiting)).toEqual(['Looked into', null, rest])
    expect(tellsOf(lookedInto.givenBack)).toEqual([
      'Looked into',
      'Ada, an agent, gave it back:',
      rest,
    ])
    expect(tellsOf(lookedInto.asking)).toEqual(['Waits for you', 'Ada, an agent, asks you:', rest])
    expect(tellsOf(lookedInto.answered)).toEqual([
      'Answered',
      'Ada, an agent, answers:',
      ['Investigate again', ...rest],
    ])
  })

  it('stands as somebody decided, or as new lines have it after an answer', () => {
    expect(stateOf('resolved', 'answered')).toBe('Resolved')
    expect(stateOf('ignored', 'asking')).toBe('Ignored')
    expect(stateOf('came back', 'answered')).toBe('Came back')
    expect(stateOf('came back', 'in hand')).toBe('Looked into')
  })

  it('has the same in its text', () => {
    expect(FaultPage.text(faultPageOf(lookedInto.asking))).toContain(
      'Ada, an agent, asks you: "Off the map, or grey?", 09:00.\n- Off the map: `does=choose&choice=0`',
    )
  })
})

describe('the lines around one of a fault', () => {
  const around = { number: 500, lines: [line(499), line(500, 'no room\n at moor'), line(501)] }
  const looked = { around: 'same', earlier: 1, later: 1 } as const

  it('have that one marked, and more at each end', () => {
    const page = faultPageOf({ around }, 'within=7d', looked)

    expect(page.around).toMatchObject({
      isWide: false,
      lines: [
        { number: 499, from: 'api', said: 'line 499', more: 0, isThis: false },
        { number: 500, said: 'no room', more: 1, isThis: true },
        { number: 501, isThis: false },
      ],
      earlier: '?within=7d&line=500&around=same&earlier=26&later=1#around',
      later: '?within=7d&line=500&around=same&earlier=1&later=26#later',
      other: '?within=7d&line=500&around=every#around',
    })
    expect(page.line?.steps[1]?.to).toBe('?within=7d&before=500#line')
    const wide = faultPageOf({ around }, 'within=7d', { ...looked, around: 'every' })
    expect(wide.line?.steps[1]?.to).toBe('?within=7d&around=every&before=500#line')
  })

  it('end where there are no more, and at 500', () => {
    const short = faultPageOf({ around }, '', { around: 'every', earlier: 2, later: 2 })
    expect([short.around?.earlier, short.around?.later]).toEqual([null, null])
    const many = { number: 0, lines: Array.from({ length: 1001 }, (_, nth) => line(nth - 500)) }
    const page = faultPageOf({ around: many }, '', { around: 'every', earlier: 500, later: 500 })
    expect([page.around?.earlier, page.around?.later]).toEqual([null, null])
    const nearly = faultPageOf({ around: many }, '', { around: 'every', earlier: 490, later: 490 })
    expect(nearly.around?.earlier).toContain('earlier=500&later=490')
    expect(nearly.around?.other).toContain('around=same')
  })

  it('stand in the text as well', () => {
    const text = FaultPage.text(faultPageOf({ around }, '', looked))

    expect(text).toContain('## The lines around it, of the same source')
    expect(text).toContain('    > 09:00:00.123 error api: no room ships=3 quay=north (1 more row)')
    expect(FaultPage.text(faultPageOf({ around }, '', { ...looked, around: 'every' }))).toContain(
      'of every source',
    )
  })
})

describe('the text of a fault', () => {
  it('has the same facts, and a line as it was written', () => {
    const text = FaultPage.text(faultPageOf())

    for (const says of [
      '# Fault 7 in mona/harbour: `no room for 3`',
      'Its words are `no room for <num>`.',
      'error, new, from 2 sources. It arose at berths.ts:41 in moor.',
      'It came 4 times in the last 24 hours, and 2,434 times in all. The last time was 1 hour ago, the first 5 hours ago.',
      '- when it came in the last 24 hours: 10:30: once, 10:45: 3 times',
      '- at most 3 within 15 minutes',
      '- sources: api 3, jobs 1',
      '## Line 14 of 2,434',
      'Number 500, 26 December, 09:00:00.123, error, from harbour-api, part berths.',
      '    [berths] no room for 3 {"ships":3,"quay":"north"}\n      at moor (src/berths.ts:41:7)',
      '- quay: north',
      'POST to this address: `does=resolve` or `does=ignore`.\n- resolve: You say that it is over. If it comes again, it is back in the list.\n',
    ])
      expect(text).toContain(says)
  })

  it('leaves out a part that a line has not', () => {
    const text = FaultPage.text(faultPageOf({ line: { ...lineSeen, part: null, fields: {} } }))

    expect(text).toContain('from harbour-api.\n')
    expect(text).not.toContain('asked for is not kept')
  })
})
