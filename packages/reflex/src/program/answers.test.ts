import { Message, Vocabulary } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { SiteVocabulary } from '../site/site-vocabulary.ts'
import { Answers, type AroundServer } from './answers.ts'
import { ServerVocabulary } from './server-vocabulary.ts'

const words = ServerVocabulary.of({
  routes: ['/orders', '/orders/[order]', '/orders/new'],
  events: { ticket: { sell: ['day', 'month'] } },
  sentences: [{ words: "can't print [ticket]", owner: 'project' }],
})

/** What Reflex reads from a message, or why it refuses it. */
const taken = (message: string) => {
  const read = Vocabulary.read(JSON.stringify(words))
  if ('refused' in read) throw new Error(read.refused)
  const reading = Message.reader(read.read, { atHome: false })(message, new Date())
  if ('refused' in reading) throw new Error(reading.refused)
  return reading.read
}

/** A server on a clock of its own. */
const server = (more: Partial<AroundServer> = {}) => {
  const due: { readonly at: number; readonly does: () => void }[] = []
  const sent: { readonly at: number; readonly message: Message }[] = []
  let now = 0
  const answers = Answers.of(words, {
    version: '4.8.1',
    by: 'person',
    on: { linux: '6.8.0', node: '26.15.1' },
    now: () => now,
    after: (milliseconds, does) => due.push({ at: now + milliseconds, does }),
    send: (message) => sent.push({ at: now, message: taken(message) }),
    ...more,
  })
  const pass = (seconds: number): void => {
    const until = now + seconds * 1000
    for (;;) {
      const [next] = due.filter(({ at }) => at <= until).toSorted((one, other) => one.at - other.at)
      if (next === undefined) break
      due.splice(due.indexOf(next), 1)
      now = next.at
      next.does()
    }
    now = until
  }
  /** Time goes by, and what was to be told in it is not: the program was stopped. */
  const stop = (seconds: number): void => {
    now += seconds * 1000
    due.splice(0)
  }
  return { ...answers, pass, stop, sent }
}

// docs/specs/009-sending/server.md
describe('what a server answers', () => {
  it('is told once a minute, as how many', () => {
    const { answered, pass, sent } = server()
    for (const path of ['/', '/orders', '/nowhere']) answered(path, 200)
    pass(59)
    expect(sent).toEqual([])
    pass(1)

    expect(sent).toMatchObject([
      { at: 60_000, message: { place: 'server', runs: 3, events: [], errors: [] } },
    ])
    pass(600)
    expect(sent).toHaveLength(1)
  })

  it('is told with as many errors as requests', () => {
    const { answered, pass, sent } = server()
    answered('/orders', 500)
    pass(1)

    expect(sent).toMatchObject([{ at: 1000, message: { runs: 1, errors: [{ step: '/orders' }] } }])
  })

  it('waits for one minute at a time, however many requests come in it', () => {
    const waits: number[] = []
    const { answered } = Answers.of(words, {
      version: '4.8.1',
      by: 'person',
      on: {},
      now: () => 0,
      after: (milliseconds) => waits.push(milliseconds),
      send: () => {},
    })
    for (let nth = 0; nth < 5; nth++) answered('/', 200)

    expect(waits).toEqual([60_000])
  })

  it('goes along with an error, which is told within a second', () => {
    const { answered, event, error, pass, sent } = server()
    answered('/', 200)
    event('ticket', 'sell', 'day')
    pass(30)
    error('no')
    pass(0.9)
    expect(sent).toEqual([])
    pass(60)

    expect(sent).toMatchObject([
      { at: 31_000, message: { runs: 1, events: [['ticket', 'sell', 'day']], errors: [{}] } },
    ])
  })

  it('is an unknown error in its route from 500 on', () => {
    const { answered, pass, sent } = server()
    answered('/orders/secret', 500)
    answered('/orders/secret', 503)
    answered('/orders/secret', 499)
    answered('/orders/secret', 500, true)
    pass(1)

    expect(JSON.stringify(sent)).not.toContain('secret')
    const error = { step: '/orders/[order]', on: { linux: '6.8.0', node: '26.15.1' } }
    expect(sent).toMatchObject([
      { at: 1000, message: { runs: 4, errors: [{ ...error, times: 2 }] } },
    ])
  })

  it.each([
    ['/orders/7', '/orders/[order]'],
    ['/orders/new', '/orders/new'],
    ['/orders/7/seats', '/orders'],
    ['/elsewhere', '/'],
    [undefined, '/'],
  ])('has the step of the path %j: %s', (path, step) => {
    const { error, pass, sent } = server()
    error(new Error("can't print secret"), path)
    pass(1)

    expect(sent[0]?.message.errors).toMatchObject([{ step, words: "can't print [ticket]" }])
  })

  it('is one thing with a number, however often the same came', () => {
    const { answered, error, event, pass, sent } = server()
    for (let nth = 0; nth < 10_002; nth += 1) answered('/', nth < 150 ? 500 : 200)
    for (let nth = 0; nth < 150; nth += 1) event('ticket', 'sell', 'month')
    error('no', '/orders')
    pass(1)
    pass(60)

    const event150 = { event: ['ticket', 'sell', 'month'], times: 150 }
    const errors = [{ step: '/', times: 150 }, { step: '/orders' }]
    expect(sent).toMatchObject([
      { at: 1000, message: { runs: 10_000, events: [event150], errors } },
      { at: 61_000, message: { runs: 2, events: [], errors: [] } },
    ])
  })

  it('goes on in the next message when it came more often than one takes', () => {
    const { event, pass, sent } = server()
    for (let nth = 0; nth < 10_001; nth += 1) event('ticket', 'sell', 'month')
    pass(120)

    const once = ['ticket', 'sell', 'month']
    expect(sent.map(({ message }) => message.events)).toEqual([
      [{ event: once, times: 10_000 }],
      [once],
    ])
  })

  it('is told at once when so much differs that there is no room for more', () => {
    let line = 0
    const { error, sent } = server({ spotsOf: () => [`index.js:${(line += 1)}:1`] })
    for (let nth = 0; nth < 120; nth += 1) error('no')

    expect(sent.map(({ at, message }) => [at, message.errors.length])).toEqual([
      [0, 50],
      [0, 50],
    ])
    expect(sent[1]?.message.errors[0]?.at).toEqual([{ file: 'index.js', line: 51, column: 1 }])
  })

  it('waits as long as is said, and begins anew after the program was stopped', () => {
    const { answered, error, pass, stop, sent } = server({ waits: { error: 5000, rest: 5000 } })
    answered('/', 200)
    stop(5.5)
    answered('/', 200)
    pass(1)
    expect(sent).toEqual([])

    stop(5)
    error('no')
    pass(5)
    expect(sent).toMatchObject([{ message: { runs: 2, errors: [{ step: '/' }] } }])
  })

  it('leaves what waits for the end', () => {
    const { answered, rest, pass, sent } = server()
    expect(rest()).toBeNull()
    answered('/', 200)

    expect(taken(String(rest()))).toMatchObject({ runs: 1 })
    expect(rest()).toBeNull()
    pass(60)
    expect(sent).toEqual([])
  })
})

describe('the vocabulary of a server', () => {
  it('is whole with its routes alone', () => {
    const { sentences, ...rest } = ServerVocabulary.of({ routes: ['/orders'] })

    expect(rest).toEqual({
      users: 'visits',
      events: {},
      steps: ['/', '/orders'],
      platforms: ['linux', 'macos', 'windows', 'node', 'bun'],
    })
    expect(sentences).toContainEqual({ words: 'ECONNREFUSED', owner: 'project' })
    expect(ServerVocabulary.of({}).steps).toEqual(['/'])
  })

  it('has the words of the pages of the same project', () => {
    const pages = SiteVocabulary.of({
      pages: ['/', '/news'],
      events: { ticket: { buy: [] } },
      sentences: [{ words: 'ECONNREFUSED', owner: 'user' }],
    })
    const both = ServerVocabulary.of({ routes: ['/news', '/api'], beside: pages })

    expect(both).toMatchObject({
      users: 'visitors',
      events: { visit: { page: ['/', '/news'] }, ticket: { buy: [] } },
      steps: ['/', '/news', '/api'],
      platforms: [
        'linux',
        'macos',
        'windows',
        'node',
        'bun',
        'chrome',
        'edge',
        'firefox',
        'safari',
      ],
    })
    expect(both.sentences.filter((sentence) => sentence.words === 'ECONNREFUSED')).toEqual([
      { words: 'ECONNREFUSED', owner: 'user' },
    ])
    expect(new Set(both.sentences.map((sentence) => sentence.words)).size).toBe(
      both.sentences.length,
    )
    expect(Vocabulary.read(JSON.stringify(both))).toHaveProperty('read')
  })
})
