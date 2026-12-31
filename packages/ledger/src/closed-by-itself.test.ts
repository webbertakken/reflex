import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const start = Date.parse('2026-12-01T00:00:00Z')

const vocabulary = {
  users: 'visitors',
  steps: ['/board'],
  sentences: [
    { words: "can't load [file]", owner: 'project' },
    { words: 'not your file: [file]', owner: 'user' },
  ],
}

const gone = { step: '/board', words: "can't load [file]" }

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const requests = (version: string, now: number, runs: number, errors: object[] = []) => {
    const message = { place: 'server', version, by: 'person', runs, errors }
    return kept.take(JSON.stringify(message), now)
  }
  return { ...kept, requests, state: () => kept.problem(1)?.standing.state }
}

type Reflex = ReturnType<typeof open>

/** Five errors in the 100 requests of an hour, and then a version that runs without one. */
const mended = (error: object = gone): Reflex => {
  const reflex = open()
  for (let nth = 0; nth < 5; nth += 1) {
    reflex.requests('1.0.0', start + 10 * nth * MINUTE, 20, [error])
  }
  reflex.requests('1.0.1', start + HOUR, 1)
  return reflex
}

/** The same once that version ran long enough. */
const closed = (error?: object): Reflex => {
  const reflex = mended(error)
  for (let hour = 2; hour <= 6; hour += 1) reflex.requests('1.0.1', start + hour * HOUR, 100)
  return reflex
}

// docs/specs/007-problems/problems.md, "Closed by itself"
describe('a problem whose errors newer versions no longer have', () => {
  it('stays open until that would prove a repair', () => {
    const reflex = mended()
    reflex.requests('1.0.1', start + HOUR + MINUTE, 30)
    reflex.settle(start + HOUR + 2 * MINUTE)

    expect(reflex.state()).toBe('new')
  })

  it('closes itself then, and says after how many requests', () => {
    const reflex = closed()
    const [closing] = reflex.whole(1, start + 7 * HOUR)?.history ?? []

    expect(reflex.state()).toBe('closed')
    expect(closing?.did).toEqual({
      does: 'close',
      byItself: { runs: 201, during: 2 * HOUR },
    })
    expect(reflex.problem(1)?.closing).toMatchObject({ version: '1.0.1', ended: null })
  })

  it('is told to whoever was away since then, and to nobody after that', () => {
    const reflex = closed()
    const numbers = (since: number) =>
      reflex.news(since, start + 8 * HOUR, 9).problems.closed.first.map(({ number }) => number)

    expect(numbers(start)).toEqual([1])
    expect(numbers(start + 7 * HOUR)).toEqual([])
    expect(reflex.news(start, start + 8 * HOUR, 9).problems.new.all).toBe(0)
  })

  it('is open again when an error comes from such a version, and not from an older one', () => {
    const reflex = closed()
    reflex.requests('1.0.0', start + 7 * HOUR, 1, [gone])
    expect(reflex.state()).toBe('closed')

    reflex.requests('1.0.2', start + 8 * HOUR, 1, [gone])
    expect(reflex.state()).toBe('new')
    expect(reflex.whole(1, start + 9 * HOUR)?.history.at(-1)).toEqual({
      at: start + 8 * HOUR,
      did: { does: 'come back' },
    })
  })

  it('goes to an agent once it came back, for nobody ever decided about it', () => {
    const reflex = closed()
    reflex.turnAutofix('on', start + 7 * HOUR)
    expect(reflex.state()).toBe('closed')

    reflex.requests('1.0.2', start + 8 * HOUR, 1, [gone])
    reflex.requests('1.0.2', start + 9 * HOUR, 1, [gone])
    expect(reflex.state()).toBe('waiting')
  })

  it('stays open once a person opened it again, and then goes nowhere by itself', () => {
    const reflex = closed()
    reflex.decide(1, 'undo', start + 7 * HOUR)
    reflex.turnAutofix('on', start + 7 * HOUR)
    reflex.requests('1.0.1', start + 8 * HOUR, 500)

    expect(reflex.state()).toBe('new')
    expect(reflex.whole(1, start + 9 * HOUR)?.history.at(-1)).toEqual({
      at: start + 7 * HOUR,
      did: { does: 'open again' },
    })
    reflex.decide(1, 'close', start + 9 * HOUR)
    expect(reflex.state()).toBe('closed')
  })

  it('closes itself as well when its repair did not hold and a later version has none', () => {
    const reflex = mended()
    const agent = 'mender-1'
    reflex.decide(1, 'repair', start + HOUR)
    reflex.act(1, { does: 'take', agent }, start + HOUR)
    reflex.act(1, { does: 'done', agent, version: '1.0.1' }, start + HOUR)
    reflex.requests('1.0.1', start + 2 * HOUR, 20, [gone])
    expect(reflex.state()).toBe('back')

    for (let hour = 3; hour < 40; hour += 1) reflex.requests('1.0.2', start + hour * HOUR, 100)
    expect(reflex.state()).toBe('closed')
  })

  it('is left alone while its task is open, and when a person chose to only count it', () => {
    for (const [decision, state] of [
      ['repair', 'waiting'],
      ['only count', 'only counted'],
    ] as const) {
      const reflex = mended()
      reflex.decide(1, decision, start + HOUR)
      reflex.requests('1.0.1', start + 9 * HOUR, 1000)
      reflex.settle(start + 10 * HOUR)
      expect(reflex.state()).toBe(state)
    }
  })

  it('is never one that came once, one of its user, or one that is only silent', () => {
    const once = open()
    once.requests('1.0.0', start, 100, [gone])
    for (let hour = 1; hour < 9; hour += 1) once.requests('1.0.1', start + hour * HOUR, 1000)
    expect(once.state()).toBe('new')

    expect(closed({ step: '/board', words: 'not your file: [file]' }).state()).toBe('new')

    const silent = open()
    for (let nth = 0; nth < 5; nth += 1) {
      silent.requests('1.0.0', start + nth * MINUTE, 20, [gone])
    }
    silent.requests('1.0.0', start + 3 * DAY, 1000)
    expect(silent.state()).toBe('new')
  })
})
