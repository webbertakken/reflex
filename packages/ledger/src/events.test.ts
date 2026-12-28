import { describe, expect, it } from 'vitest'
import { FactAt } from './fact-at.ts'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)

const words = ['build', 'end', 'badly'] as const

const vocabulary = {
  users: 'repositories',
  ways: { terminal: 200, 'by hand': 100 },
  events: { build: { start: [], end: ['well', 'badly'] }, 'a / b': { 'c.d': [] } },
}

const run = { place: 'machine', version: '1.0.4', by: 'pipeline' }

const open = (began: string, all: object = vocabulary) => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(all), at(began))
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  return {
    tell: (moment: string, message: object) => {
      const taken = kept.take(JSON.stringify({ ...run, ...message }), at(moment))
      expect(taken).toMatchObject({ counted: true })
    },
    askWhy: (address: string, moment: string) => {
      const fact = FactAt.read(address)
      return fact && kept.askWhy(fact, at(moment))
    },
    fact: (address: string, moment: string) => {
      const fact = FactAt.read(address)
      return fact && kept.fact(fact, at(moment))
    },
    lately: (moment: string) => kept.project(at(moment), 0),
  }
}

/** Every repository of these numbers used it once in this month. */
const use = (
  ledger: ReturnType<typeof open>,
  month: string,
  numbers: readonly number[],
  way = 'terminal',
) => {
  for (const number of numbers) {
    ledger.tell(`${month}-10T10:00`, { repository: { number, way, folders: [number, number + 1] } })
  }
}

/** Of which times it tells, when it began on 2 November. */
const periodsAt = (moment: string) =>
  open('2026-11-02T00:00')
    .lately(moment)
    .events.periods.map((one) => Object.keys(one)[0])

const rounded = (value: number | null | undefined) => value && Math.round(value)

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('what happened in a project', () => {
  it('is told of the last two whole months, in the order of the vocabulary', () => {
    const ledger = open('2026-09-20T00:00')
    ledger.tell('2026-09-30T23:59', { events: [['build', 'start']] })
    ledger.tell('2026-10-01T00:00', { events: [words, words, ['build', 'end', 'well']] })
    ledger.tell('2026-11-30T23:59', { events: [words, ['a / b', 'c.d']] })
    ledger.tell('2026-12-01T00:00', { events: [words] })

    const month = 2026 * 12 + 10
    expect(ledger.lately('2026-12-26T00:00').events).toEqual({
      periods: [{ month }, { month: month - 1 }],
      all: 3,
      first: [
        { event: ['build', 'end', 'well'], counts: [0, 1] },
        { event: words, counts: [1, 2] },
        { event: ['a / b', 'c.d'], counts: [1, 0] },
      ],
    })
  })

  it('is told of weeks or of days while there are no two months', () => {
    expect(periodsAt('2027-01-01T00:00')).toEqual(['week', 'week'])
    expect(periodsAt('2027-02-01T00:00')).toEqual(['month', 'month'])
    expect(periodsAt('2026-11-16T00:00')).toEqual(['week', 'week'])
    expect(periodsAt('2026-11-15T23:59')).toEqual(['day', 'day'])
    expect(periodsAt('2026-11-03T12:00')).toEqual(['day'])
    expect(periodsAt('2026-11-02T12:00')).toEqual([])
  })

  it('never has what a test did, and says who did the rest', () => {
    const ledger = open('2026-11-01T00:00')
    ledger.tell('2026-11-10T10:00', { by: 'test', events: [['build', 'start'], words] })
    ledger.tell('2026-11-10T10:00', { by: 'agent', events: [words] })
    ledger.tell('2026-11-11T10:00', { by: 'person', events: [words, words] })
    ledger.tell('2026-11-12T10:00', { events: [words] })

    expect(ledger.lately('2026-11-23T00:00').events.first).toEqual([
      { event: words, counts: [0, 4] },
    ])
    expect(ledger.fact('2026-11/happened/build/end/badly', '2026-12-01T00:00')).toMatchObject({
      value: 4,
      isCounted: true,
      by: { person: 2, pipeline: 1, agent: 1 },
    })
    expect(ledger.fact('2026-11/happened/build/start', '2026-12-01T00:00')).toMatchObject({
      value: 0,
    })
  })

  it('came as often as a server says', () => {
    const ledger = open('2026-11-01T00:00')
    const place = { place: 'server', by: 'person' }
    ledger.tell('2026-11-10T10:00', { ...place, events: [words, { event: words, times: 500 }] })
    ledger.tell('2026-11-11T10:00', { ...place, events: [{ event: words, times: 20 }] })

    expect(ledger.fact('2026-11/happened/build/end/badly', '2026-12-01T00:00')?.value).toBe(521)
  })

  it('is no fact before its time is over, nor when it is on no list', () => {
    const ledger = open('2026-11-01T00:00')
    ledger.tell('2026-11-10T10:00', { events: [['a / b', 'c.d']] })
    const valueOf = (address: string, moment = '2026-12-01T00:00') =>
      ledger.fact(address, moment)?.value

    expect(valueOf('2026-11/happened/a%20%2F%20b/c.d')).toBe(1)
    expect(valueOf('2026-11/happened/a%20%2F%20b/c.d', '2026-11-30T23:59')).toBeUndefined()
    expect(valueOf('2026-10/happened/a%20%2F%20b/c.d')).toBeUndefined()
    expect(valueOf('2026-11/happened/build/end')).toBeUndefined()
  })

  it('has room for the 60 that happen most, and counts the others', () => {
    const types = Array.from({ length: 70 }, (_, nth) => `type-${nth}`)
    const ledger = open('2026-11-01T00:00', { users: 'visits', events: { page: { open: types } } })
    ledger.tell('2026-11-10T10:00', { events: types.map((type) => ['page', 'open', type]) })
    ledger.tell('2026-11-10T10:00', {
      events: types.slice(10).map((type) => ['page', 'open', type]),
    })
    const { all, first } = ledger.lately('2026-11-23T00:00').events

    expect([all, first.length]).toEqual([70, 60])
    expect(first[0]?.event).toEqual(['page', 'open', 'type-10'])
    expect(first[59]?.event).toEqual(['page', 'open', 'type-69'])
  })

  it('stands apart from the parts and the pages that were visited', () => {
    const pages = Array.from({ length: 70 }, (_, nth) => `/news/${nth}`)
    const visit = { part: ['/', '/news'], page: pages, leave: [] }
    const ledger = open('2026-11-01T00:00', {
      users: 'visits',
      events: { visit, ticket: { buy: [] } },
    })
    const tell = (...events: string[][]) => ledger.tell('2026-11-10T10:00', { events })
    tell(...pages.map((page) => ['visit', 'page', page]))
    tell(['visit', 'part', '/news'], ['visit', 'part', '/news'], ['visit', 'part', '/'])
    tell(['visit', 'page', '/news/69'], ['visit', 'leave'], ['ticket', 'buy'])
    const lately = ledger.lately('2026-11-23T00:00')
    const names = ({ first }: (typeof lately)['events']) => first.map(({ event }) => event.at(-1))

    expect(names(lately.events)).toEqual(['leave', 'buy'])
    expect(names(lately.parts)).toEqual(['/', '/news'])
    expect([lately.pages.all, lately.pages.first.length]).toEqual([70, 60])
    expect(names(lately.pages).slice(0, 2)).toEqual(['/news/69', '/news/0'])
  })
})

describe('the ways in of a project', () => {
  it('are told of the last whole month, beside the one before it', () => {
    const ledger = open('2026-10-01T00:00')
    use(ledger, '2026-10', [1, 400, 1000])
    use(ledger, '2026-11', [1, 800])
    use(ledger, '2026-11', [1], 'by hand')
    const { ways } = ledger.lately('2026-12-26T00:00')

    expect(ways?.month).toBe(2026 * 12 + 10)
    expect(
      ways?.ways.map(({ way, repositories, before, folders }) => [
        way,
        ...[repositories, before, folders].map(rounded),
      ]),
    ).toEqual([
      [null, 2, 3, 3],
      ['terminal', 2, 3, 3],
      ['by hand', 1, 0, 2],
    ])
  })

  it('say nothing of a month that was not seen whole', () => {
    const ledger = open('2026-10-02T00:00')
    use(ledger, '2026-10', [1])
    use(ledger, '2026-11', [1])

    expect(ledger.lately('2026-12-26T00:00').ways?.ways[0]).toMatchObject({ before: null })
    expect(ledger.lately('2026-11-26T00:00').ways).toBeNull()
  })

  it.each([
    ['nobody counts repositories', { ...vocabulary, users: 'visitors' }],
    ['there is none', { ...vocabulary, ways: {} }],
  ])('are not told where %s', (_, all) => {
    expect(open('2026-10-01T00:00', all).lately('2026-12-26T00:00').ways).toBeNull()
  })

  it('are facts that can be asked after, and so are the folders', () => {
    const ledger = open('2026-10-01T00:00')
    use(ledger, '2026-11', [1, 800])
    use(ledger, '2026-11', [1], 'by hand')
    const now = '2026-12-26T00:00'
    const valueOf = (address: string) => rounded(ledger.fact(address, now)?.value)

    expect(valueOf('2026-11/used/terminal')).toBe(2)
    expect(valueOf('2026-11/used/by%20hand')).toBe(1)
    expect(valueOf('2026-11/folders')).toBe(4)
    expect(valueOf('2026-11/folders/by%20hand')).toBe(2)
    expect(valueOf('2026-11/used/on%20foot')).toBeUndefined()
    expect(valueOf('2026-12/folders')).toBeUndefined()

    expect(ledger.askWhy('2026-11/used/by%20hand', now)).toEqual({ done: true })
    expect(ledger.fact('2026-11/used/by%20hand', now)?.why?.fact).toMatchObject({ way: 'by hand' })
    expect(ledger.fact('2026-11/used/terminal', now)?.why).toBeNull()
  })

  it('tell of nobody as new or come back after a month that was too full to tell', () => {
    const ledger = open('2026-09-01T00:00', { ...vocabulary, ways: { terminal: 1 } })
    const everybody = Array.from({ length: 90 }, (_, nth) => 1 + nth * 7)
    use(ledger, '2026-10', everybody)
    use(ledger, '2026-11', [1, 800])
    const valueOf = (address: string) => ledger.fact(address, '2026-12-26T00:00')?.value

    expect(valueOf('2026-10/used')).toBeUndefined()
    expect(rounded(valueOf('2026-11/used'))).toBe(2)
    expect(valueOf('2026-11/new')).toBeUndefined()
    expect(valueOf('2026-11/came-back')).toBeUndefined()
    expect(ledger.lately('2026-12-26T00:00').ways?.ways[0]).toMatchObject({ before: null })
  })

  it('are no facts of a project that counts its users otherwise', () => {
    const ledger = open('2026-10-01T00:00', { ...vocabulary, users: 'visitors' })

    expect(ledger.fact('2026-11/folders', '2026-12-26T00:00')).toBeNull()
    expect(ledger.fact('2026-11/used/terminal', '2026-12-26T00:00')).toBeNull()
  })
})
