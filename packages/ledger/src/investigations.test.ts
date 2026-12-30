import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import type { FaultLookedAt } from './logs.ts'
import { memory } from './memory.ts'

const DAY = 86_400_000
const now = Date.parse('2026-12-26T10:00:00Z')
const fault = { fault: 1, name: 'lines' } as const
const looked: FaultLookedAt = {
  time: { since: now - DAY, stretch: DAY / 24, many: 24 },
  which: { is: 'latest' },
  around: { isWide: false, before: 1, after: 1 },
}
const vocabulary = {
  users: 'visits',
  steps: ['pull'],
  sentences: [{ words: 'no route', means: 'x', owner: 'project' }],
}

const all = { levels: [], from: [], notFrom: [] }
const listed = { order: 'last', words: null, withAll: false, most: 9 } as const

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: true })
  ledger.publish(JSON.stringify(vocabulary), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  const send = (line: string, at = now) =>
    kept.logs.add([{ at, level: 'error', from: 'api', line }], now)
  send('no room for 3 ships')
  send('no room for 4 ships')
  return {
    ...kept,
    send,
    state: () => kept.fault(1, looked, now)?.fault.state,
  }
}

describe('looking into a fault', () => {
  it('goes onto the queue with its words, once at a time', () => {
    const ledger = open()

    expect(ledger.investigate(1, now)).toEqual({ done: true })
    expect(ledger.investigate(1, now + 1)).toEqual({ done: true })

    const about = { words: 'no room for <num> ships' }
    expect(ledger.queue(now).whys).toMatchObject([{ fact: fault, value: 2, about }])
    expect(ledger.untold()).toMatchObject([{ why: { fact: fault, about } }])
    expect(ledger.news(0, now, 4).whys.waiting).toMatchObject({ all: 1, first: [{ about }] })
    expect(ledger.logs.faults(all, { ...looked.time, many: 25 }, listed, now).faults).toMatchObject(
      [{ number: 1, looked: 'waiting' }],
    )
    expect(ledger.fault(1, looked, now)?.lookedInto).toMatchObject({
      about,
      value: 2,
      why: { task: { state: 'waiting' } },
    })
  })

  it('makes it resolved once its agent says that it is repaired', () => {
    const ledger = open()
    ledger.investigate(1, now)
    ledger.actOnWhy(fault, { does: 'take', agent: 'Ada' }, now)

    expect(ledger.actOnWhy(fault, { does: 'done', agent: 'Ada', version: 'soon' }, now)).toEqual({
      refused: 'a version is a number like 1.0.4, or a commit',
    })
    expect(ledger.actOnWhy(fault, { does: 'done', agent: 'Ben', version: '1.0.5' }, now)).toEqual({
      refused: 'another agent has it',
    })
    expect(ledger.state()).toBe('new')
    expect(
      ledger.actOnWhy(fault, { does: 'done', agent: 'Ada', version: '1.0.5' }, now),
    ).toMatchObject({ task: { state: 'answered', answer: 'Repaired in 1.0.5.' } })
    expect(ledger.state()).toBe('resolved')
  })

  it('leaves it open when its agent only says why it is so', () => {
    const ledger = open()
    ledger.investigate(1, now)
    ledger.actOnWhy(fault, { does: 'take', agent: 'Ada' }, now)
    ledger.actOnWhy(fault, { does: 'answer', agent: 'Ada', words: 'The quay is full.' }, now)

    expect(ledger.state()).toBe('new')
  })

  it('is refused for one that is a problem, and for one that is not there', () => {
    const ledger = open()
    const errors = [{ step: 'pull', words: 'no route' }]
    const message = { place: 'server', version: '1.0.4', by: 'person', errors }
    ledger.take(JSON.stringify(message), now)
    ledger.send('no route')

    const [found] = ledger.logs.ofProblem(1)

    expect(ledger.investigate(Number(found?.number), now)).toEqual({
      refused: 'it is problem 1, which has choices of its own',
    })
    expect(ledger.investigate(99, now)).toEqual({ refused: 'there is no such fact' })
    expect(ledger.fault(99, looked, now)).toBeNull()
  })

  it('stays on the queue when the fault was forgotten meanwhile', () => {
    const ledger = open()
    ledger.investigate(1, now)
    ledger.logs.forget(now)

    expect(ledger.queue(now).whys).toMatchObject([{ value: 2, about: null }])
    expect(ledger.fact(fault, now)).toMatchObject({ about: null, isCounted: false, value: 2 })
  })
})
