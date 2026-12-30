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
    waiting: (moment: string) => kept.project(at(moment), 1).news.whys.waiting.first,
    takeNames: (names: readonly object[]) => {
      expect(kept.takeNames(JSON.stringify({ names }))).toHaveProperty('events')
    },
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

const rounded = (value: number | null | undefined) => value && Math.round(value)

describe('how often something happened', () => {
  it('never has what a test did, and says who did the rest', () => {
    const ledger = open('2026-11-01T00:00')
    ledger.tell('2026-11-10T10:00', { by: 'test', events: [['build', 'start'], words] })
    ledger.tell('2026-11-10T10:00', { by: 'agent', events: [words] })
    ledger.tell('2026-11-11T10:00', { by: 'person', events: [words, words] })
    ledger.tell('2026-11-12T10:00', { events: [words] })

    expect(ledger.fact('2026-11/happened/build/end/badly', '2026-12-01T00:00')).toMatchObject({
      value: 4,
      isCounted: true,
      by: { person: 2, pipeline: 1, agent: 1 },
      about: { named: 'build end badly' },
    })
    expect(ledger.fact('2026-11/happened/build/start', '2026-12-01T00:00')).toMatchObject({
      value: 0,
    })
  })

  it('can be asked after, by the name that its makers gave it', () => {
    const ledger = open('2026-11-01T00:00')
    ledger.takeNames([{ events: [words], name: 'Builds that ended badly', means: 'It broke.' }])
    ledger.tell('2026-11-10T10:00', { events: [words] })
    ledger.askWhy('2026-11-10/happened/build/end/badly', '2026-11-10T11:00')

    expect(ledger.waiting('2026-11-10T12:00')).toMatchObject([
      { value: 1, about: { named: 'Builds that ended badly' } },
    ])
  })

  it('came as often as a server says', () => {
    const ledger = open('2026-11-01T00:00')
    const place = { place: 'server', by: 'person' }
    ledger.tell('2026-11-10T10:00', { ...place, events: [words, { event: words, times: 500 }] })
    ledger.tell('2026-11-11T10:00', { ...place, events: [{ event: words, times: 20 }] })

    expect(ledger.fact('2026-11/happened/build/end/badly', '2026-12-01T00:00')?.value).toBe(521)
  })

  it('is a fact of any time that was seen, and of none before it, nor when it is on no list', () => {
    const ledger = open('2026-11-01T00:00')
    ledger.tell('2026-11-10T10:00', { events: [['a / b', 'c.d']] })
    const valueOf = (address: string, moment = '2026-12-01T00:00') =>
      ledger.fact(address, moment)?.value

    expect(valueOf('2026-11/happened/a%20%2F%20b/c.d')).toBe(1)
    // Whoever asks why it happened need not wait until the day is over.
    expect(valueOf('2026-11-10/happened/a%20%2F%20b/c.d', '2026-11-10T10:01')).toBe(1)
    expect(valueOf('2026-11-11/happened/a%20%2F%20b/c.d', '2026-11-10T10:01')).toBeUndefined()
    expect(valueOf('2026-10/happened/a%20%2F%20b/c.d')).toBeUndefined()
    expect(valueOf('2026-11/happened/build/end')).toBeUndefined()
    expect(valueOf('2026-11/happened/build/end/well')).toBe(0)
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
