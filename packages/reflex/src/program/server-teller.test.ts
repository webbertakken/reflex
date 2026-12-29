import { describe, expect, it } from 'vitest'
import type { AroundServer } from './answers.ts'
import { ServerTeller } from './server-teller.ts'
import { ServerVocabulary } from './server-vocabulary.ts'

const words = ServerVocabulary.of({
  routes: ['/orders'],
  events: { ticket: { sell: ['day'] } },
  sentences: [{ words: "can't print [ticket]", owner: 'project' }],
})

/** A server whose timers all go off when somebody waits, and all that it sent. */
const server = (more: Partial<AroundServer> = {}) => {
  const timers: (() => void)[] = []
  const sent: unknown[] = []
  const teller = ServerTeller.of(words, {
    version: '4.8.1',
    by: 'person',
    on: {},
    now: () => 0,
    after: (_, then) => timers.push(then),
    send: (message) => sent.push(JSON.parse(message)),
    ...more,
  })
  const wait = (): void => {
    for (const then of timers.splice(0)) then()
  }
  return { ...teller, wait, sent }
}

const BROKE = "can't print a7"
const errors = [{ step: '/orders', words: "can't print [ticket]" }]

// docs/specs/009-sending/server.md, "What the makers call"
describe('a server that tells for others', () => {
  it('tells an error with the version that it is of, apart from its own', () => {
    const { answered, event, error, wait, sent } = server()
    answered('/orders', 200)
    event('ticket', 'sell', 'day')
    error(BROKE, '/orders')
    error(BROKE, '/orders', { version: '4.7.0' })
    error(BROKE, '/orders', { version: '4.7.0' })
    wait()

    const its = { version: '4.8.1', runs: 1, events: [['ticket', 'sell', 'day']], errors }
    const other = { version: '4.7.0', runs: 0, events: [], errors: [{ ...errors[0], times: 2 }] }
    expect(sent).toMatchObject([its, other])
  })

  // server.md, "Jobs"
  it('tells a job that it did as a run, of the version that did it', () => {
    const { ran, by, wait, sent } = server()
    ran()
    by('pipeline').ran({ version: '4.7.0' })
    by('pipeline').ran({ version: '4.7.0' })
    by('pipeline').ran({ version: null })
    wait()

    expect(sent).toMatchObject([
      { by: 'person', version: '4.8.1', runs: 1, errors: [] },
      { by: 'pipeline', version: '4.7.0', runs: 2, errors: [] },
    ])
    expect(sent).toHaveLength(2)
  })

  it('tells where its own error arose, and never where it read that of another process', () => {
    const { error, wait, sent } = server({
      spotsOf: (thrown) => (thrown instanceof Error ? ['src/orders.ts:12:3'] : []),
    })
    const broke = new Error('no', { cause: BROKE })
    error(broke, '/orders')
    error(broke, '/orders', { version: '4.8.1' })
    wait()

    expect(sent).toEqual([
      expect.objectContaining({
        errors: [
          { ...errors[0], on: {}, at: ['src/orders.ts:12:3'] },
          { ...errors[0], on: {} },
        ],
      }),
    ])
  })

  it('tells what an agent did apart from what persons did', () => {
    const { event, by, wait, sent, rest } = server()
    event('ticket', 'sell', 'day')
    by('agent').event('ticket', 'sell', 'day')
    by('agent').answered('/orders', 200)
    by('agent').error(BROKE, '/orders', { version: '4.7.0' })
    wait()
    by('pipeline').event('ticket', 'sell', 'day')

    const events = [['ticket', 'sell', 'day']]
    expect(sent).toMatchObject([
      { by: 'person', runs: 0, events },
      { by: 'agent', version: '4.8.1', runs: 1, events },
      { by: 'agent', version: '4.7.0', errors },
    ])
    const [left] = rest()
    expect(JSON.parse(left ?? '')).toMatchObject({ by: 'pipeline', events })
  })

  it('takes all of a test for a test', () => {
    const { by, wait, sent } = server({ by: 'test' })
    by('agent').event('ticket', 'sell', 'day')
    wait()

    expect(sent).toMatchObject([{ by: 'test' }])
  })

  it('forgets what waits of each cause as it is turned off', () => {
    const { by, turn, wait, sent } = server()
    const { event } = by('agent')
    event('ticket', 'sell', 'day')
    turn('off')
    event('ticket', 'sell', 'day')
    wait()

    expect(sent).toEqual([])
  })

  it('tells nothing of one that has no version', () => {
    const { error, wait, sent, rest } = server()
    error(BROKE, '/orders', { version: null })
    wait()

    expect([sent, rest()]).toEqual([[], []])
  })

  it('hands over what waits of each as it ends', () => {
    const { error, rest } = server()
    error(BROKE, '/orders')
    error(BROKE, '/orders', { version: '4.7.0' })

    const [its, other] = rest()
    expect(JSON.parse(its ?? '')).toMatchObject({ version: '4.8.1', errors })
    expect(JSON.parse(other ?? '')).toMatchObject({ version: '4.7.0', errors })
    expect(rest()).toEqual([])
  })
})

describe('the switch of a server', () => {
  it('is on until somebody turns it', () => {
    const { isOn, turn } = server()
    expect(isOn()).toBe(true)

    turn('off')
    expect(isOn()).toBe(false)

    turn('on')
    expect(isOn()).toBe(true)
  })

  it('tells nothing while it is off, nor what waited or happened then once it is on again', () => {
    const { answered, event, error, turn, wait, rest, sent } = server()
    const all = (): void => {
      answered('/orders', 500)
      event('ticket', 'sell', 'day')
      error(BROKE, '/orders')
      error(BROKE, '/orders', { version: '4.7.0' })
    }
    all()
    turn('off')
    all()
    turn('on')
    wait()
    expect([sent, rest()]).toEqual([[], []])

    error(BROKE, '/orders')
    wait()
    expect(sent).toMatchObject([{ version: '4.8.1', runs: 0, events: [], errors }])
  })
})
