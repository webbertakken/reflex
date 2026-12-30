import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const start = Date.parse('2026-12-01T00:00:00Z')

const vocabulary = {
  users: 'visitors',
  steps: Array.from({ length: 40 }, (_, page) => `/page/${page}`),
  sentences: [
    { words: "can't load [file]", owner: 'project' },
    { words: 'not your file: [file]', owner: 'user' },
  ],
}

const gone = (page: number) => ({ step: `/page/${page}`, words: "can't load [file]" })

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  /** Tells of a visit, and gives whether a task went onto the queue by itself. */
  const visit = (now: number, errors: object[] = [], version = '1.0.0'): boolean => {
    const message = { place: 'browser', version, by: 'person', runs: 1, errors }
    const outcome = kept.take(JSON.stringify(message), now)
    if (!('counted' in outcome)) throw new Error('it was not counted')
    return outcome.toTell
  }

  return {
    ...kept,
    publish: ledger.publish,
    visit,
    state: (number: number) => kept.problem(number)?.standing.state,
    autofix: (now: number) => kept.project(now, 12).autofix,
  }
}

// docs/specs/008-tasks/tasks.md, "Autofix"
describe('autofix', () => {
  it('is off until a person turns it on', () => {
    const { visit, state, autofix } = open()

    expect(visit(start, [gone(1)])).toBe(false)
    expect(state(1)).toBe('new')
    expect(autofix(start)).toMatchObject({ since: null, open: 1 })
  })

  it('sends each problem once, however many errors it has', () => {
    const { visit, state, problem, turnAutofix, untold, whole } = open()
    turnAutofix('on', start)

    expect(visit(start, [gone(1)])).toBe(true)
    expect(visit(start + 1, [gone(1)])).toBe(false)
    expect(visit(start + 2, [gone(1), gone(2)])).toBe(true)
    expect([state(1), state(2)]).toEqual(['waiting', 'waiting'])
    expect(problem(1)?.wentByItself).toBe(true)
    expect(untold()).toHaveLength(2)
    expect(whole(1, start + 2)?.history).toEqual([
      { at: start, did: { does: 'put', byItself: true } },
    ])
  })

  it('sends an unknown error as well, and never one of its user', () => {
    const { visit, state, turnAutofix } = open()
    turnAutofix('on', start)
    visit(start, [{ step: '/page/1' }, { step: '/page/2', words: 'not your file: [file]' }])

    expect([state(1), state(2)]).toEqual(['waiting', 'new'])
  })

  it('sends those that were open already, the oldest first', () => {
    const { visit, state, turnAutofix, untold, autofix } = open()
    visit(start, [gone(1)])
    visit(start + MINUTE, [gone(2)])

    expect(turnAutofix('on', start + HOUR)).toEqual({ done: true })
    expect([state(1), state(2)]).toEqual(['waiting', 'waiting'])
    expect(untold().map((one) => 'problem' in one && one.problem)).toEqual([1, 2])
    expect(autofix(start + HOUR)).toEqual({
      since: start + HOUR,
      open: 0,
      most: 30,
      isFull: false,
    })
  })

  it('leaves alone what a person decided about', () => {
    const { visit, state, decide, act, turnAutofix, autofix } = open()
    visit(start, [gone(1), gone(2), gone(3), gone(4)])
    decide(1, 'only count', start)
    decide(2, 'close', start)
    decide(3, 'repair', start)
    act(3, { does: 'take back' }, start)

    expect(autofix(start)).toMatchObject({ open: 1 })
    turnAutofix('on', start + 1)
    expect([1, 2, 3, 4].map(state)).toEqual(['only counted', 'closed', 'new', 'waiting'])
  })

  it('leaves alone what stopped, until an error of it comes again', () => {
    const { visit, state, turnAutofix } = open()
    for (let nth = 0; nth < 10; nth += 1) visit(start + nth * MINUTE, [gone(1)])
    for (let nth = 0; nth < 60; nth += 1) visit(start + HOUR + nth * MINUTE, [], '1.0.1')

    turnAutofix('on', start + 3 * HOUR)
    expect(state(1)).toBe('new')

    expect(visit(start + 4 * HOUR, [gone(1)], '1.0.1')).toBe(true)
    expect(state(1)).toBe('waiting')
  })

  it('leaves alone what nobody met for 30 days', () => {
    const { visit, sweep, state, turnAutofix, autofix } = open()
    visit(start, [gone(1)])
    sweep(start + 31 * DAY)

    expect(autofix(start + 31 * DAY)).toMatchObject({ open: 0 })
    turnAutofix('on', start + 31 * DAY)
    expect(state(1)).toBe('new')
  })

  it('leaves a repair that did not hold to a person', () => {
    const { visit, state, act, turnAutofix } = open()
    turnAutofix('on', start)
    visit(start, [gone(1)])
    act(1, { does: 'take', agent: 'mender' }, start + 1)
    act(1, { does: 'done', agent: 'mender', version: '1.0.1' }, start + 2)

    expect(visit(start + HOUR, [gone(1)], '1.0.1')).toBe(false)
    expect(state(1)).toBe('back')
  })

  it('sends at most 30 in 24 hours, and the others once there is room', () => {
    const { visit, state, turnAutofix, autofix, untold } = open()
    turnAutofix('on', start)
    for (let page = 0; page < 32; page += 1) visit(start + page, [gone(page)])

    expect(untold()).toHaveLength(30)
    expect([state(30), state(31), state(32)]).toEqual(['waiting', 'new', 'new'])
    expect(autofix(start + HOUR)).toMatchObject({ open: 2, isFull: true })

    expect(visit(start + DAY + HOUR)).toBe(true)
    expect([state(31), state(32)]).toEqual(['waiting', 'waiting'])
    expect(autofix(start + DAY + HOUR)).toMatchObject({ open: 0, isFull: false })
  })

  it('sends nothing more once it is off, and leaves what is on the queue', () => {
    const { visit, state, turnAutofix } = open()
    turnAutofix('on', start)
    visit(start, [gone(1)])

    expect(turnAutofix('off', start + 1)).toEqual({ done: true })
    expect(visit(start + 2, [gone(2)])).toBe(false)
    expect([state(1), state(2)]).toEqual(['waiting', 'new'])
  })

  it('says since when it is on, also when it is turned on twice', () => {
    const { turnAutofix, autofix, news } = open()
    turnAutofix('on', start)
    turnAutofix('on', start + HOUR)

    expect(autofix(start + HOUR).since).toBe(start)
    expect(news(start, start + HOUR, 4).isAutofixed).toBe(true)
  })

  it('stays as it is when a new vocabulary is published', () => {
    const { turnAutofix, publish, autofix } = open()
    turnAutofix('on', start)
    publish(JSON.stringify(vocabulary), start + 1)

    expect(autofix(start + 1).since).toBe(start)
  })
})
