import { Message, Vocabulary } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { SiteVocabulary } from '../site/site-vocabulary.ts'
import { Answers } from './answers.ts'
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
const server = () => {
  const due: { readonly at: number; readonly does: () => void }[] = []
  const sent: { readonly at: number; readonly message: Message }[] = []
  let now = 0
  const answers = Answers.of(words, {
    version: '4.8.1',
    by: 'person',
    on: { linux: '6.8.0', node: '26.15.1' },
    after: (milliseconds, does) => due.push({ at: now + milliseconds, does }),
    send: (message) => sent.push({ at: now, message: taken(message) }),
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
  return { ...answers, pass, sent }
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
      after: (milliseconds) => waits.push(milliseconds),
      send: () => {},
    })
    for (let nth = 0; nth < 5; nth++) answered('/', 200)

    expect(waits).toEqual([60_000])
  })

  it('goes along with what is told within a second', () => {
    const { answered, event, pass, sent } = server()
    answered('/', 200)
    pass(59.5)
    event('ticket', 'sell', 'day')
    pass(0.6)
    expect(sent).toEqual([])
    pass(60)

    expect(sent).toMatchObject([
      { at: 60_500, message: { runs: 1, events: [['ticket', 'sell', 'day']] } },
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
    expect(sent).toMatchObject([{ at: 1000, message: { runs: 4, errors: [error, error] } }])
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

  it('keeps to what Reflex takes, and carries requests over', () => {
    const { answered, error, event, pass, sent } = server()
    for (let nth = 0; nth < 10_002; nth += 1) answered('/', nth < 150 ? 500 : 200)
    for (let nth = 0; nth < 150; nth += 1) event('ticket', 'sell', 'month')
    pass(1)
    error('no')
    pass(1)
    pass(60)

    expect(
      sent.map(({ message: { runs, events, errors } }) => [runs, events.length, errors.length]),
    ).toEqual([
      [10_000, 100, 100],
      [2, 0, 1],
    ])
  })

  it('leaves what waits for the end', () => {
    const { answered, rest } = server()
    expect(rest()).toBeNull()
    answered('/', 200)

    expect(taken(String(rest()))).toMatchObject({ runs: 1 })
    expect(rest()).toBeNull()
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
