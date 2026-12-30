import { describe, expect, it } from 'vitest'
import { FactAt } from './fact-at.ts'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const start = Date.parse('2026-12-01T00:00:00Z')

const words = "can't load [file]"
const sentence = { words, owner: 'project', repair: 'a file that is gone' }
const agent = 'mender-1'
const take = { does: 'take', agent } as const
const question = { words: 'Since which release?', choices: ['The last', 'All'], pick: 0 }

const at = (address: string): FactAt => {
  const fact = FactAt.read(address)
  if (fact === null) throw new Error(`${address} is no fact`)
  return fact
}

/** A ledger that saw five errors of one problem in its first five hours, two of them in 1.0.1. */
const open = (users = 'visitors', sql = memory()) => {
  const ledger = Ledger.open(sql, { atHome: false })
  const vocabulary = { users, steps: ['/start'], sentences: [sentence] }
  ledger.publish(JSON.stringify(vocabulary), start - 100 * DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const visit = (now: number, version: string, runs: number, errors = 0, tells?: string[]) => {
    const message = {
      place: 'browser',
      version,
      by: 'person',
      runs,
      errors: errors === 0 ? [] : [{ step: '/start', words }],
      ...(tells && { visitor: { day: new Date(now).toISOString().slice(0, 10), tells } }),
    }
    expect(kept.take(JSON.stringify(message), now)).toMatchObject({ counted: true })
  }
  for (let hour = 0; hour < 5; hour++)
    visit(start + hour * HOUR, hour < 3 ? '1.0.0' : '1.0.1', 1, 1)

  const value = (address: string, now: number) => kept.fact(at(address), now)?.value ?? null
  return {
    ...kept,
    visit,
    value,
    repair: (version: string, now: number) => {
      kept.decide(1, 'repair', now)
      kept.act(1, take, now)
      kept.act(1, { does: 'done', agent, version }, now)
    },
  }
}

const now = start + 6 * HOUR

describe('a fact by its address', () => {
  it('tells what was counted of a problem, and what that is about', () => {
    const ledger = open()

    expect(ledger.fact(at('1/errors'), now)).toEqual({
      fact: { problem: 1, name: 'errors' },
      users: 'visitors',
      value: 5,
      isCounted: true,
      about: { place: 'browser', step: '/start', called: null, harm: null, file: null, sentence },
      by: null,
      why: null,
      history: [],
    })
    expect(ledger.value('1/versions', now)).toBe(2)
    expect(ledger.value('1/rate', now)).toBeCloseTo(4 / (6 * HOUR), 12)
  })

  it('counts a version only once it told the error', () => {
    const ledger = open()
    ledger.visit(now, '1.0.2', 1)

    expect(ledger.value('1/versions', now)).toBe(2)
  })

  it('tells of a repair what the runs since then say', () => {
    const ledger = open()
    expect(ledger.value('1/runs', now)).toBeNull()
    expect(ledger.value('1/expected', now)).toBeNull()

    ledger.repair('1.0.2', now)
    ledger.visit(now + HOUR, '1.0.2', 1)
    expect(ledger.value('1/runs', now + HOUR)).toBe(1)
    expect(ledger.value('1/expected', now + HOUR)).toBeGreaterThan(0)
    expect(ledger.value('1/after-repair', now + HOUR)).toBeNull()

    ledger.visit(now + 2 * HOUR, '1.0.2', 1, 1)
    expect(ledger.value('1/runs', now + 2 * HOUR)).toBeNull()
    expect(ledger.value('1/after-repair', now + 2 * HOUR)).toBe(1)
    expect(ledger.value('1/errors', now + 2 * HOUR)).toBe(6)
  })

  it('has no rate once no error came for 30 days', () => {
    const ledger = open()

    expect(ledger.value('1/rate', start + 30 * DAY)).toBeGreaterThan(0)
    expect(ledger.value('1/rate', start + 32 * DAY)).toBeNull()
  })

  it('tells who used the project in a month that is over', () => {
    const ledger = open()
    const visitor = (month: string, ...tells: string[]) =>
      ledger.visit(Date.parse(`${month}-10T12:00:00Z`), '1.0.1', 1, 0, ['Day.New', ...tells])
    visitor('2026-12', 'Month.New')
    visitor('2026-12', 'Month.New')
    visitor('2027-01', 'Month.Returning')
    visitor('2027-02', 'Month.Returning', 'ThreeMonthsInARow')
    visitor('2027-02', 'Month.Returning', 'ThreeMonthsInARow')
    const march = Date.parse('2027-03-02T00:00:00Z')

    expect(ledger.value('2026-12/used', march)).toBe(2)
    expect(ledger.value('2027-01/came-back', march)).toBe(0.5)
    expect(ledger.value('2026-12/new', march)).toBe(2)
    expect(ledger.value('2027-01/new', march)).toBe(0)
    expect(ledger.value('2026-12-10/used', march)).toBe(2)
    expect(ledger.value('2027-02/three-months', march)).toBe(2)
    expect(ledger.value('2026-07/came-back', march)).toBeNull()
    expect(ledger.value('2026-07/three-months', march)).toBeNull()
    expect(ledger.value('2027-03/used', march)).toBeNull()
    expect(ledger.value('2027-02/used', Date.parse('2027-02-28T23:00:00Z'))).toBeNull()
    expect(ledger.value('2026-07/used', march)).toBeNull()
  })

  it('is not there where nothing is known', () => {
    const ledger = open('visits')

    expect(ledger.fact(at('2/errors'), now)).toBeNull()
    expect(ledger.fact(at('1/runs'), now)).toBeNull()
    expect(ledger.fact(at('2026-11/came-back'), now)).toBeNull()
  })
})

describe('asking why', () => {
  const errors = at('1/errors')

  it('puts a task on the queue that keeps what the fact said', () => {
    const ledger = open()
    expect(ledger.askWhy(errors, now)).toEqual({ done: true })
    ledger.visit(now + 1, '1.0.0', 1, 1)

    expect(ledger.fact(errors, now + 1)).toMatchObject({
      value: 6,
      why: { fact: errors, value: 5, asked: now, task: { asks: 'why', state: 'waiting' } },
    })
  })

  it('asks once, until there is an answer', () => {
    const ledger = open()
    ledger.askWhy(errors, now)
    expect(ledger.askWhy(errors, now + 1)).toEqual({ done: true })
    ledger.actOnWhy(errors, take, now + 2)
    expect(ledger.askWhy(errors, now + 3)).toEqual({ done: true })
    expect(ledger.fact(errors, now)?.why).toMatchObject({ asked: now, task: { state: 'in hand' } })

    ledger.actOnWhy(errors, { does: 'answer', agent, words: 'The file has another name.' }, now + 4)
    expect(ledger.askWhy(errors, now + 5)).toEqual({ done: true })
    expect(ledger.fact(errors, now)?.why).toMatchObject({
      asked: now + 5,
      task: { state: 'waiting' },
    })
  })

  it('is refused at what is not told', () => {
    const refused = { refused: 'there is no such fact' }

    expect(open().askWhy(at('2/errors'), now)).toEqual(refused)
    expect(open().askWhy(at('1/runs'), now)).toEqual(refused)
  })

  it('can be taken back, and then nobody asked', () => {
    const ledger = open()
    ledger.askWhy(errors, now)
    ledger.askWhy(at('1/rate'), now)
    ledger.actOnWhy(errors, { does: 'take back' }, now + 1)

    expect(ledger.fact(errors, now)?.why).toBeNull()
    expect(ledger.fact(at('1/rate'), now)?.why).not.toBeNull()
    expect(ledger.actOnWhy(errors, take, now + 2)).toEqual({ refused: 'nobody asked why' })
  })

  it('has all that was done to it, and to those before it that an agent had', () => {
    const ledger = open()
    const answer = { does: 'answer', agent, words: 'The file has another name.' } as const
    ledger.askWhy(errors, now)
    ledger.actOnWhy(errors, { does: 'take back' }, now + 1)
    ledger.askWhy(errors, now + 2)
    expect(ledger.fact(errors, now + 2)?.history).toEqual([])

    ledger.actOnWhy(errors, take, now + 3)
    ledger.actOnWhy(errors, answer, now + 4)
    ledger.askWhy(errors, now + 5)
    ledger.askWhy(at('1/rate'), now + 5)
    ledger.actOnWhy(at('1/rate'), take, now + 5)
    const before = [
      { at: now + 2, did: { does: 'ask why' } },
      { at: now + 3, did: take },
      { at: now + 4, did: answer },
    ]
    expect(ledger.fact(errors, now + 5)?.history).toEqual(before)

    ledger.actOnWhy(errors, take, now + 6)
    expect(ledger.fact(errors, now + 6)?.history).toEqual([
      ...before,
      { at: now + 5, did: { does: 'ask why' } },
      { at: now + 6, did: take },
    ])
  })

  it('fails at once when what is kept is the address of no fact', () => {
    const sql = memory()
    const ledger = open('visitors', sql)
    ledger.askWhy(errors, now)
    sql.run(`UPDATE whys SET fact = '1/other'`)

    expect(() => ledger.news(start, now, 4)).toThrow('1/other is the address of no fact')
  })

  it('follows the rules of every task', () => {
    const ledger = open()
    ledger.askWhy(errors, now)
    ledger.actOnWhy(errors, take, now)

    expect(ledger.actOnWhy(errors, { does: 'take', agent: 'mender-2' }, now)).toEqual({
      refused: 'another agent has it',
    })
    expect(ledger.fact(errors, now)?.why?.task).toMatchObject({ agent })
  })

  it('leaves the repair of its problem alone', () => {
    const ledger = open()
    ledger.askWhy(errors, now)
    expect(ledger.problem(1)).toMatchObject({ task: null, standing: { state: 'new' } })
    expect(ledger.whole(1, now)?.history).toEqual([])

    ledger.repair('1.0.2', now)
    ledger.actOnWhy(errors, take, now)
    ledger.settle(now)
    expect(ledger.problem(1)).toMatchObject({ task: { asks: 'repair', state: 'repaired' } })
    expect(ledger.fact(errors, now)?.why?.task).toMatchObject({ asks: 'why', state: 'in hand' })
  })

  it('still shows what was asked once the fact itself is gone', () => {
    const ledger = open()
    ledger.askWhy(at('1/rate'), now)

    expect(ledger.fact(at('1/rate'), start + 32 * DAY)).toMatchObject({
      value: ledger.value('1/rate', now),
      isCounted: false,
      why: { asked: now },
    })
  })
})

describe('what the first page tells of whys', () => {
  it('is what is open, and what was answered since a moment', () => {
    const ledger = open()
    const [errors, versions, rate] = [at('1/errors'), at('1/versions'), at('1/rate')]
    for (const [nth, fact] of [errors, versions, rate].entries()) ledger.askWhy(fact, now + nth)
    ledger.actOnWhy(versions, take, now + 4)
    ledger.actOnWhy(rate, take, now + 5)
    ledger.actOnWhy(rate, { does: 'ask', agent, question }, now + 6)

    const about = { place: 'browser', step: '/start', called: null, file: null, sentence }
    expect(ledger.news(start, now, 4).whys).toMatchObject({
      asking: { all: 1, first: [{ fact: rate, about }] },
      answered: { all: 0, first: [] },
      'in hand': { all: 1, first: [{ fact: versions, value: 2, about }] },
      waiting: { all: 1, first: [{ fact: errors, value: 5, about }] },
    })

    ledger.actOnWhy(rate, { does: 'choose', choice: 1 }, now + 7)
    expect(ledger.news(start, now, 4).whys).toMatchObject({
      asking: { all: 0 },
      'in hand': { all: 2, first: [{ fact: rate }, { fact: versions }] },
    })
    expect(ledger.news(start, now, 1).whys['in hand']).toMatchObject({ all: 2, first: [{}] })
    expect(ledger.news(start, now, 1).whys['in hand'].first).toHaveLength(1)

    ledger.actOnWhy(versions, { does: 'answer', agent, words: 'It is an old file.' }, now + 8)
    expect(ledger.news(now + 8, now + 8, 4).whys.answered.all).toBe(1)
    expect(ledger.news(now + 9, now + 9, 4).whys.answered.all).toBe(0)
  })

  it('is about no problem when somebody asked after a month', () => {
    const ledger = open()
    ledger.askWhy(at('2026-11/used'), now)

    expect(ledger.news(start, now, 4).whys.waiting.first).toMatchObject([{ about: null, value: 0 }])
  })

  it('leaves out what was taken back, and tells of the last that was asked', () => {
    const ledger = open()
    const errors = at('1/errors')
    ledger.askWhy(errors, now)
    ledger.actOnWhy(errors, take, now)
    ledger.actOnWhy(errors, { does: 'answer', agent, words: 'It is an old file.' }, now)
    ledger.askWhy(errors, now + 1)
    expect(ledger.news(start, now, 4).whys).toMatchObject({
      answered: { all: 0 },
      waiting: { all: 1 },
    })

    ledger.actOnWhy(errors, { does: 'take back' }, now + 2)
    expect(ledger.news(start, now, 4).whys).toMatchObject({
      answered: { all: 1 },
      waiting: { all: 0 },
    })
  })
})
