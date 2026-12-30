import type { FaultSeen, FaultState, LogLineShown } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FaultPage } from './fault-page.ts'
import { faultSeen, lineSeen, faultPageOf } from './fault-story.ts'
import { problem } from './night.ts'

const steps = (seen: Partial<FaultSeen>, query = '') =>
  faultPageOf(seen, query).line?.steps.map(({ to }) => to)

const choices = (state: FaultState) =>
  faultPageOf({ fault: { ...faultSeen.fault, state } }).choices.map(({ name }) => name)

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
        { text: '<num>', isBlank: true },
      ],
      arose: 'berths.ts:41 in moor',
      came: 'It came 4 times in the last 24 hours, the last time 1 hour ago, and first 5 hours ago. 2,434 lines of it are kept.',
      back: '/mona/harbour/errors?',
      here: '/mona/harbour/errors/7?',
    })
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
      { called: 'Levels', between: [{ name: 'error', came: 4, share: 100 }] },
    ])
  })

  it('names no parts where a line has none, and says so of all where all were read', () => {
    expect(called({ parts: [{ name: null, came: 4 }] })).toEqual(['Sources', 'Levels'])
    expect(called({ partsOf: 4 })).toContain('Parts')
    const quiet = {
      ...faultSeen.fault,
      sources: [],
      levels: { debug: 0, info: 0, warn: 0, error: 0 },
    }
    expect(called({ fault: quiet, parts: [] })).toEqual([])
  })

  it('goes on without a line that is not kept any more', () => {
    const page = faultPageOf({ line: null })

    expect(page.line).toBeNull()
    expect(FaultPage.text(page)).toContain('The line that was asked for is not kept any more.')
  })
})

const line = (number: number, says = `line ${number}`): LogLineShown => ({
  ...lineSeen,
  number,
  line: says,
})

describe('the lines around one of a fault', () => {
  const around = { number: 500, lines: [line(499), line(500, 'no room\n at moor'), line(501)] }
  const looked = { around: 'same', earlier: 1, later: 1 } as const

  it('have that one marked, and more at each end', () => {
    const page = faultPageOf({ around }, 'within=7d', looked)

    expect(page.line?.around).toMatchObject({
      isWide: false,
      lines: [
        { number: 499, from: 'api', said: 'line 499', more: 0, isThis: false },
        { number: 500, said: 'no room', more: 1, isThis: true },
        { number: 501, isThis: false },
      ],
      earlier: '?within=7d&line=500&around=same&earlier=26&later=1#around',
      later: '?within=7d&line=500&around=same&earlier=1&later=26#later',
      other: '?within=7d&line=500&around=every#around',
      close: '?within=7d&line=500#line',
    })
    expect(page.line?.steps[1]?.to).toBe('?within=7d&around=same&before=500#line')
    expect(page.line?.toAround).toBe('?within=7d&line=500&around=same#around')
  })

  it('end where there are no more, and at 500', () => {
    const short = faultPageOf({ around }, '', { around: 'every', earlier: 2, later: 2 })
    expect([short.line?.around?.earlier, short.line?.around?.later]).toEqual([null, null])
    const many = { number: 0, lines: Array.from({ length: 1001 }, (_, nth) => line(nth - 500)) }
    const page = faultPageOf({ around: many }, '', { around: 'every', earlier: 500, later: 500 })
    expect([page.line?.around?.earlier, page.line?.around?.later]).toEqual([null, null])
    const nearly = faultPageOf({ around: many }, '', { around: 'every', earlier: 490, later: 490 })
    expect(nearly.line?.around?.earlier).toContain('earlier=500&later=490')
    expect(nearly.line?.around?.other).toContain('around=same')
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
      '# Fault 7 in mona/harbour: `no room for <num>`',
      'error, new. It arose at berths.ts:41 in moor.',
      'It came 4 times in the last 24 hours, the last time 1 hour ago, and first 5 hours ago. 2,434 lines of it are kept.',
      '- its course in the last 24 hours, in 4 parts: 0 1 3 0',
      '- sources: api 3, jobs 1',
      '## Line 14 of 2,434',
      'Number 500, 26 December, 09:00:00.123, error, from harbour-api, part berths.',
      '    [berths] no room for 3 {"ships":3,"quay":"north"}\n      at moor (src/berths.ts:41:7)',
      '- quay: north',
      'POST to this address: `does=resolve` or `does=ignore`.\n- resolve: It is over. The next line of it brings it back.\n',
    ])
      expect(text).toContain(says)
  })

  it('leaves out a part that a line has not', () => {
    const text = FaultPage.text(faultPageOf({ line: { ...lineSeen, part: null, fields: {} } }))

    expect(text).toContain('from harbour-api.\n')
    expect(text).not.toContain('asked for is not kept')
  })
})
