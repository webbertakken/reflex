import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const start = Date.parse('2026-12-01T00:00:00Z')

const kind = 'a file that is gone'
const steps = Array.from({ length: 12 }, (_, page) => `/page/${page}`)

const vocabulary = {
  users: 'visitors',
  steps,
  sentences: [
    { words: "can't load [file]", owner: 'project', repair: kind },
    { words: 'not your file: [file]', owner: 'user', repair: kind },
  ],
}

const gone = (page: number) => ({ step: `/page/${page}`, words: "can't load [file]" })

const open = (sql = memory()) => {
  const ledger = Ledger.open(sql, { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const visit = (version: string, now: number, errors: object[] = [], place = 'browser') => {
    const message = { place, version, by: 'person', runs: 1, errors }
    const outcome = kept.take(JSON.stringify(message), now)
    if (!('counted' in outcome)) throw new Error('it was not counted')
    return outcome
  }

  return {
    ...kept,
    visit,
    /** So many visits that see no error, a minute after each other. */
    quiet: (version: string, visits: number, from: number, place?: string) => {
      for (let nth = 0; nth < visits; nth++) visit(version, from + nth * MINUTE, [], place)
    },
    state: (number: number) => kept.problem(number)?.standing.state,
  }
}

const agent = 'mender-1'
const take = { does: 'take', agent } as const
const done = (version: string) => ({ does: 'done', agent, version }) as const

/** A ledger with a problem of five errors in a hundred visits, whose repair 1.0.1 holds. */
const repaired = () => {
  const ledger = open()
  for (let nth = 0; nth < 5; nth++) ledger.visit('1.0.0', start + nth * MINUTE, [gone(1)])
  ledger.quiet('1.0.0', 95, start + 5 * MINUTE)
  ledger.decide(1, 'repair', start + 2 * HOUR)
  ledger.act(1, take, start + 2 * HOUR)
  ledger.act(1, done('1.0.1'), start + 3 * HOUR)
  return ledger
}

// tasks.md, "Onto the queue"
describe('what a person decides about a problem', () => {
  it('is that an agent repairs it, once, however often that is said', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    expect(ledger.state(1)).toBe('new')
    expect(ledger.problem(1)).toMatchObject({ task: null, wentByItself: false })

    expect(ledger.decide(1, 'repair', start + 1)).toEqual({ done: true })
    expect(ledger.decide(1, 'repair', start + 2)).toEqual({ done: true })
    expect(ledger.state(1)).toBe('waiting')
    expect(ledger.problem(1)?.task).toEqual({ asks: 'repair', state: 'waiting', since: start + 1 })
  })

  it('is that it is only counted', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])

    expect(ledger.decide(1, 'only count', start)).toEqual({ done: true })
    expect(ledger.state(1)).toBe('only counted')
  })

  it('can be undone until an agent has it', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])

    ledger.decide(1, 'only count', start)
    expect(ledger.decide(1, 'undo', start)).toEqual({ done: true })
    expect(ledger.state(1)).toBe('new')

    ledger.decide(1, 'repair', start)
    expect(ledger.decide(1, 'undo', start)).toEqual({ done: true })
    expect(ledger.decide(1, 'undo', start)).toEqual({ done: true })
    expect(ledger.state(1)).toBe('new')

    ledger.decide(1, 'repair', start)
    ledger.act(1, take, start)
    expect(ledger.decide(1, 'undo', start)).toEqual({ refused: 'an agent has it' })
    expect(ledger.state(1)).toBe('in hand')
  })

  it('is refused while an agent has it, or while its repair holds', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.decide(1, 'repair', start)
    expect(ledger.decide(1, 'only count', start)).toEqual({ refused: 'it is on the queue' })

    ledger.act(1, take, start)
    expect(ledger.decide(1, 'repair', start)).toEqual({ refused: 'an agent has it' })
    expect(ledger.decide(1, 'only count', start)).toEqual({ refused: 'an agent has it' })

    ledger.act(1, done('1.0.1'), start)
    expect(ledger.decide(1, 'repair', start)).toEqual({ refused: 'it is repaired in 1.0.1' })
    expect(ledger.decide(1, 'only count', start)).toEqual({ refused: 'it is repaired in 1.0.1' })
    expect(ledger.decide(1, 'undo', start)).toEqual({ refused: 'it is repaired in 1.0.1' })
  })

  it('is refused about what is no problem', () => {
    const ledger = open()
    const words = 'not your file: [file]'
    ledger.visit('1.0.0', start, [{ step: '/page/1', words }])

    expect(ledger.problem(1)?.errors).toBe(1)
    expect(ledger.decide(1, 'repair', start)).toEqual({ refused: 'it is an error of its user' })
    expect(ledger.decide(2, 'repair', start)).toEqual({ refused: 'there is no problem 2' })
    expect(ledger.act(2, take, start)).toEqual({ refused: 'there is no problem 2' })
  })
})

// tasks.md, "Off the queue"
/** Five errors in 1.0.0, then 1.0.1 without one. */
const closed = () => {
  const ledger = open()
  for (let nth = 0; nth < 5; nth++) ledger.visit('1.0.0', start + nth * MINUTE, [gone(1)])
  ledger.visit('1.0.1', start + HOUR)
  expect(ledger.decide(1, 'close', start + 2 * HOUR)).toEqual({ done: true })
  return ledger
}

// problems.md, "Closed by a person"
describe('a problem that a person closed', () => {
  it('is over, once, however often that is said', () => {
    const ledger = closed()
    expect(ledger.decide(1, 'close', start + 3 * HOUR)).toEqual({ done: true })
    expect(ledger.state(1)).toBe('closed')
    expect(ledger.whole(1, start + 3 * HOUR)?.history).toEqual([
      { at: start + 2 * HOUR, did: { does: 'close', byItself: null } },
    ])
  })

  it('is in no list of what is open', () => {
    const { problems } = closed().news(0, start + 3 * HOUR, 9)
    expect(Object.values(problems).map(({ all }) => all)).toEqual(
      Object.values(problems).map(() => 0),
    )
  })

  it('asks again when an error comes from the last version there was, or from a later one', () => {
    for (const version of ['1.0.1', '1.0.2']) {
      const ledger = closed()
      ledger.visit(version, start + 4 * HOUR, [gone(1)])
      expect(ledger.state(1)).toBe('new')
      expect(ledger.whole(1, start + 5 * HOUR)?.history).toEqual([
        { at: start + 2 * HOUR, did: { does: 'close', byItself: null } },
        { at: start + 4 * HOUR, did: { does: 'come back' } },
      ])
    }
  })

  it('stays closed when an error comes from an older version', () => {
    const ledger = closed()
    ledger.visit('1.0.0', start + 4 * HOUR, [gone(1)])
    ledger.visit('0.9.0', start + 4 * HOUR, [gone(1)])
    expect(ledger.state(1)).toBe('closed')
  })

  it('goes by the highest version, when an old one ran for the first time after it', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.visit('0.9.0', start + HOUR)
    ledger.decide(1, 'close', start + 2 * HOUR)
    ledger.visit('1.0.0', start + 3 * HOUR, [gone(1)])
    expect(ledger.state(1)).toBe('new')
  })

  it('can be opened again, repaired and only counted, and closed once more after it came back', () => {
    const ledger = closed()
    ledger.decide(1, 'undo', start + 3 * HOUR)
    expect(ledger.state(1)).toBe('new')

    ledger.decide(1, 'close', start + 3 * HOUR)
    ledger.decide(1, 'only count', start + 3 * HOUR)
    expect(ledger.state(1)).toBe('only counted')
    ledger.decide(1, 'close', start + 3 * HOUR)
    expect(ledger.state(1)).toBe('closed')

    ledger.visit('1.0.1', start + 4 * HOUR, [gone(1)])
    ledger.decide(1, 'close', start + 5 * HOUR)
    expect(ledger.state(1)).toBe('closed')

    ledger.decide(1, 'repair', start + 6 * HOUR)
    expect(ledger.state(1)).toBe('waiting')
    expect(ledger.decide(1, 'close', start + 6 * HOUR)).toEqual({ refused: 'it is on the queue' })
  })

  it('is one whose repair did not hold as well, and then asks as before', () => {
    const ledger = repaired()
    expect(ledger.decide(1, 'close', start + 3 * HOUR)).toEqual({
      refused: 'it is repaired in 1.0.1',
    })
    ledger.visit('1.0.1', start + 4 * HOUR, [gone(1)])
    ledger.decide(1, 'close', start + 5 * HOUR)
    expect(ledger.state(1)).toBe('closed')

    ledger.visit('1.0.1', start + 6 * HOUR, [gone(1)])
    expect(ledger.state(1)).toBe('back')
  })
})

describe('an agent', () => {
  it('has a task alone', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    expect(ledger.act(1, take, start)).toEqual({ refused: 'it is not on the queue' })

    ledger.decide(1, 'repair', start)
    expect(ledger.act(1, take, start)).toMatchObject({ task: { state: 'in hand', agent } })
    expect(ledger.act(1, { ...take, agent: 'mender-2' }, start)).toEqual({
      refused: 'another agent has it',
    })
  })

  it('leaves all that was said to the next one, but for its signs of life', () => {
    const ledger = open()
    const question = { words: 'Wait, or go on?', choices: ['Wait', 'Go on'], pick: 0 }
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.decide(1, 'repair', start)
    ledger.act(1, take, start + 1)
    ledger.act(1, take, start + 2)
    ledger.act(1, { does: 'ask', agent, question }, start + 3)
    ledger.act(1, { does: 'alive', agent }, start + 4)
    ledger.act(1, { does: 'choose', choice: 1 }, start + 5)
    ledger.act(1, { does: 'alive', agent }, start + 6)
    ledger.act(1, { does: 'give back', agent, why: 'I cannot read the logs.' }, start + 7)
    ledger.act(1, { does: 'give back', agent, why: 'I cannot read the logs.' }, start + 8)
    ledger.decide(1, 'undo', start + 9)
    ledger.decide(1, 'repair', start + 10)

    expect(ledger.whole(1, start + 10)?.history).toEqual([
      { at: start, did: { does: 'put', byItself: false } },
      { at: start + 1, did: take },
      { at: start + 3, did: { does: 'ask', agent, question } },
      { at: start + 5, did: { does: 'choose', choice: 1 } },
      { at: start + 7, did: { does: 'give back', agent, why: 'I cannot read the logs.' } },
      { at: start + 9, did: { does: 'take back' } },
      { at: start + 10, did: { does: 'put', byItself: false } },
    ])
  })

  it('keeps its task by a sign of life, however long it takes', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.decide(1, 'repair', start)
    ledger.act(1, take, start)
    ledger.act(1, { does: 'alive', agent }, start + 50 * MINUTE)
    const other = { ...take, agent: 'mender-2' }

    expect(ledger.act(1, other, start + 100 * MINUTE)).toEqual({ refused: 'another agent has it' })
    expect(ledger.act(1, other, start + 110 * MINUTE)).toMatchObject({
      task: { agent: 'mender-2' },
    })
  })
})

// problems.md, "From the first error to the proof"
describe('a repair', () => {
  it('is said, then being proven, and then proven by the errors that do not come', () => {
    const ledger = repaired()
    expect(ledger.state(1)).toBe('repaired')

    ledger.quiet('1.0.1', 100, start + 3 * HOUR)
    expect(ledger.problem(1)?.standing).toMatchObject({ state: 'being proven', thirds: 2 })

    ledger.quiet('1.0.1', 20, start + 5 * HOUR)
    expect(ledger.state(1)).toBe('proven')
  })

  // problems.md, "On a server the hours count as well"
  it('is not proven on a server before it ran for long enough as well', () => {
    const ledger = open()
    // An error every two hours, and hardly any request.
    for (let nth = 0; nth < 7; nth++)
      ledger.visit('1.0.0', start + nth * 2 * HOUR, [gone(1)], 'server')
    const out = start + 13 * HOUR
    ledger.decide(1, 'repair', out - 1)
    ledger.act(1, take, out - 1)
    ledger.act(1, done('1.0.1'), out)

    // Chance explains it once in twenty times after 0.65 times the 13 hours before.
    ledger.quiet('1.0.1', 60, out + HOUR, 'server')
    const standing = ledger.problem(1)?.standing
    expect(standing).toMatchObject({ state: 'being proven', thirds: 0, since: out + HOUR })
    expect(standing?.state === 'being proven' && standing.lasts).toBeCloseTo(8.42 * HOUR, -5)

    ledger.quiet('1.0.1', 1, out + 9 * HOUR, 'server')
    expect(ledger.problem(1)?.standing).toMatchObject({ state: 'being proven', thirds: 2 })
    ledger.quiet('1.0.1', 1, out + 9.5 * HOUR, 'server')
    expect(ledger.state(1)).toBe('proven')
  })

  it('stays proven when the version before it runs on, and tells what was expected then', () => {
    const ledger = repaired()
    ledger.quiet('1.0.1', 120, start + 3 * HOUR)
    ledger.settle(start + 6 * HOUR)
    const expected = (120 * 4) / 100
    ledger.quiet('1.0.0', 900, start + 7 * HOUR)

    expect(ledger.problem(1)?.standing).toEqual({ state: 'proven', expected })
  })

  it('does not hold when an error comes from its version, or from a later one', () => {
    const ledger = repaired()
    ledger.quiet('1.0.1', 10, start + 3 * HOUR)
    ledger.visit('1.0.0', start + 4 * HOUR, [gone(1)])
    expect(ledger.state(1)).toBe('being proven')

    ledger.visit('1.0.2', start + 4 * HOUR, [gone(1)])
    expect(ledger.problem(1)?.standing).toMatchObject({ state: 'back', came: 1 })
  })

  it('that did not hold can be asked for again, and undone, and only counted', () => {
    const ledger = repaired()
    ledger.visit('1.0.1', start + 4 * HOUR, [gone(1)])

    ledger.decide(1, 'repair', start + 5 * HOUR)
    expect(ledger.state(1)).toBe('waiting')

    ledger.decide(1, 'undo', start + 5 * HOUR)
    expect(ledger.state(1)).toBe('back')

    ledger.decide(1, 'only count', start + 5 * HOUR)
    expect(ledger.state(1)).toBe('only counted')

    ledger.decide(1, 'undo', start + 5 * HOUR)
    expect(ledger.state(1)).toBe('back')
  })

  it('counts from when its version came out, also when the agent says so later', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.decide(1, 'repair', start)
    ledger.act(1, take, start)
    ledger.visit('1.0.1', start + HOUR)
    ledger.act(1, done('1.0.1'), start + 2 * HOUR)

    expect(ledger.state(1)).toBe('being proven')
    expect(ledger.problem(1)?.versions).toContainEqual({
      version: { name: '1.0.1', cameOut: start + HOUR },
      errors: 0,
      runs: 1,
    })
  })
})

// docs/specs/008-tasks/tasks.md, "How a task ends"
describe('a repair in a version that nobody heard of', () => {
  /** A task that an agent took, and versions that came out since. */
  const inHand = (...out: string[]) => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.decide(1, 'repair', start + HOUR)
    ledger.act(1, take, start + HOUR)
    for (const [nth, version] of out.entries()) ledger.visit(version, start + (nth + 2) * HOUR)
    return ledger
  }
  const at = start + 9 * HOUR

  it('is told which one came out since the task was taken, for that may have it', () => {
    const ledger = inHand('1.0.2', '1.0.3')

    expect(ledger.act(1, done('1.0.1'), at)).toMatchObject({ newer: '1.0.3' })
    expect(inHand('1.0.2').act(1, done('1.0.2'), at)).not.toHaveProperty('newer')
    expect(inHand('1.0.2').act(1, done('1.0.4'), at)).not.toHaveProperty('newer')
    expect(inHand().act(1, done('1.0.1'), at)).not.toHaveProperty('newer')
  })

  it('goes by the other one as soon as its agent says so, and not once that is judged', () => {
    const ledger = inHand('1.0.2')
    ledger.act(1, done('1.0.1'), at)
    expect(ledger.state(1)).toBe('repaired')

    expect(ledger.act(1, done('1.0.2'), at + 1)).toMatchObject({ task: { version: '1.0.2' } })
    expect(ledger.state(1)).toBe('being proven')
    expect(ledger.whole(1, at + 1)?.history.map(({ did }) => did)).toContainEqual(done('1.0.2'))

    ledger.visit('1.0.2', at + HOUR, [gone(1)])
    expect(ledger.act(1, done('1.0.4'), at + 2 * HOUR)).toEqual({ refused: 'it has ended' })
    expect(ledger.act(1, done('1.0.2'), at + 2 * HOUR)).toMatchObject({
      task: { version: '1.0.2' },
    })
  })
})

describe('what happened since a moment', () => {
  it('counts the problems that came, but no error of a user', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.visit('1.0.0', start + HOUR, [gone(1), gone(2)])
    ledger.visit('1.0.0', start + HOUR, [{ step: '/page/3', words: 'not your file: [file]' }])
    ledger.visit('1.0.0', start + HOUR, [{ step: '/page/3' }])

    expect(ledger.happened(start)).toMatchObject({ came: 3 })
    expect(ledger.happened(start + 1)).toMatchObject({ came: 2 })
    expect(ledger.happened(start + HOUR + 1)).toMatchObject({ came: 0 })
  })

  it('counts a proof once, when it is noticed: with the first visit of an hour, or when asked', () => {
    const ledger = repaired()
    ledger.quiet('1.0.1', 60, start + 3 * HOUR)
    ledger.quiet('1.0.1', 60, start + 4 * HOUR)
    expect(ledger.state(1)).toBe('proven')
    expect(ledger.happened(start)).toMatchObject({ proven: 0, failed: 0 })

    ledger.visit('1.0.1', start + 5 * HOUR)
    expect(ledger.happened(start + 5 * HOUR)).toMatchObject({ proven: 1, failed: 0 })
    expect(ledger.happened(start + 5 * HOUR + 1)).toMatchObject({ proven: 0 })

    ledger.settle(start + 6 * HOUR)
    ledger.visit('1.0.1', start + 6 * HOUR)
    expect(ledger.happened(start + 5 * HOUR + 1)).toMatchObject({ proven: 0 })

    const asked = repaired()
    asked.quiet('1.0.1', 120, start + 3 * HOUR)
    asked.settle(start + 5 * HOUR + 7)
    expect(asked.happened(start + 5 * HOUR + 7)).toMatchObject({ proven: 1 })
  })

  it('counts a repair that did not hold at its first error, and then as no proof', () => {
    const ledger = repaired()
    ledger.quiet('1.0.1', 120, start + 3 * HOUR)
    ledger.settle(start + 6 * HOUR)
    expect(ledger.happened(start)).toMatchObject({ proven: 1, failed: 0 })

    ledger.visit('1.0.1', start + 7 * HOUR, [gone(1)])
    ledger.visit('1.0.1', start + 8 * HOUR, [gone(1)])
    expect(ledger.happened(start)).toMatchObject({ proven: 0, failed: 1 })
    expect(ledger.happened(start + 7 * HOUR)).toMatchObject({ failed: 1 })
    expect(ledger.happened(start + 7 * HOUR + 1)).toMatchObject({ failed: 0 })
  })

  it('counts no repair as failed for the errors of an older version', () => {
    const ledger = repaired()
    ledger.visit('1.0.1', start + 3 * HOUR)
    ledger.visit('1.0.0', start + 4 * HOUR, [gone(1)])

    expect(ledger.happened(start)).toMatchObject({ failed: 0 })
  })

  it('counts a repair that had failed before its agent told of it', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.decide(1, 'repair', start)
    ledger.act(1, take, start)
    ledger.visit('1.0.1', start + HOUR, [gone(1)])
    ledger.act(1, done('1.0.1'), start + 2 * HOUR)

    expect(ledger.happened(start + 2 * HOUR)).toMatchObject({ failed: 1 })
  })
})

// tasks.md, "Trust"
describe('the trust in a kind of repair', () => {
  /** Has these pages break, repaired and proven, one after the other. */
  const prove = (ledger: ReturnType<typeof open>, pages: number[], from: number, quiet = 1) => {
    for (const [nth, page] of pages.entries()) {
      const [now, number] = [from + nth * DAY, page]
      const version = `1.${from / DAY}.${nth}`
      for (let error = 0; error < 5; error++) ledger.visit(`${version}-rc`, now, [gone(page)])
      ledger.decide(number, 'repair', now + HOUR)
      ledger.act(number, take, now + HOUR)
      ledger.act(number, done(`${version}.1`), now + quiet * HOUR)
      ledger.quiet(`${version}.1`, 60, now + (quiet + 1) * HOUR)
      ledger.settle(now + (quiet + 3) * HOUR)
      expect(ledger.state(number)).toBe('proven')
    }
  }
  const five = [1, 2, 3, 4, 5]
  const later = start + 6 * DAY

  it('is asked for once five in a row were proven, but for one that had stopped before', () => {
    const ledger = open()
    prove(ledger, [1, 2, 3, 4], start)
    prove(ledger, [5], start + 4 * DAY, 3)
    expect(ledger.trusts()).toEqual([])

    prove(ledger, [6], start + 5 * DAY)
    expect(ledger.trusts()).toEqual([{ kind, held: 5 }])
  })

  it('grows once with each proof, however often its agent tells of it', () => {
    const ledger = open()
    prove(ledger, [1], start)
    const again = done(`1.${start / DAY}.0.1`)
    for (let nth = 0; nth < 5; nth++) {
      expect(ledger.act(1, again, start + DAY)).toMatchObject({ task: { state: 'repaired' } })
    }

    expect(ledger.trusts()).toEqual([])
    expect(ledger.happened(start + 5 * HOUR)).toMatchObject({ proven: 0 })
  })

  it('does not grow with what is unknown, for that has no kind', () => {
    const ledger = open()
    ledger.visit('1.0.0', start, [{ step: '/page/1' }, { step: '/page/2' }])
    ledger.visit('1.0.0', start + 1, [{ step: '/page/1' }])
    ledger.decide(1, 'repair', start + 2)
    ledger.act(1, take, start + 2)
    ledger.act(1, done('1.0.1'), start + 2)
    ledger.quiet('1.0.1', 60, start + 3)
    ledger.settle(start + 2 * HOUR)

    expect(ledger.happened(start)).toMatchObject({ came: 2, proven: 1 })
    expect(ledger.trust(kind, 'yes')).toHaveProperty('refused')
  })

  it('lets the next of that kind go by itself, at most three in a day', () => {
    const ledger = open()
    prove(ledger, five, start)
    expect(ledger.trust(kind, 'yes')).toEqual({ done: true })
    expect(ledger.trusts()).toEqual([])

    const told = [6, 7, 8, 9].map((page) => ledger.visit('2.0.0', later, [gone(page)]).toTell)
    expect(told).toEqual([true, true, true, false])
    expect(ledger.visit('2.0.0', later, [gone(6)]).toTell).toBe(false)
    expect([6, 7, 8, 9].map(ledger.state)).toEqual(['waiting', 'waiting', 'waiting', 'new'])
    expect(ledger.problem(6)?.wentByItself).toBe(true)
    expect(ledger.problem(1)?.wentByItself).toBe(false)
    expect(ledger.whole(6, later)?.history).toEqual([
      { at: later, did: { does: 'put', byItself: true } },
    ])

    ledger.visit('2.0.0', later + DAY, [gone(10)])
    expect(ledger.state(10)).toBe('waiting')
  })

  it('lets nothing go that is unknown, or its user’s own, or of a test', () => {
    const ledger = open()
    prove(ledger, five, start)
    ledger.trust(kind, 'yes')
    ledger.visit('2.0.0', later, [
      { step: '/page/6' },
      { step: '/page/6', words: 'not your file: [file]' },
    ])

    expect(ledger.state(6)).toBe('new')
    expect(ledger.state(7)).toBe('new')
  })

  it('is gone with the first repair that does not hold', () => {
    const ledger = open()
    prove(ledger, five, start)
    ledger.trust(kind, 'yes')
    ledger.visit('9.0.0', later, [gone(5)])
    ledger.visit('9.0.0', later, [gone(6)])

    expect(ledger.state(5)).toBe('back')
    expect(ledger.state(6)).toBe('new')
    expect(ledger.trust(kind, 'yes')).toEqual({
      refused: 'five repairs of this kind in a row have to hold first',
    })
  })

  it('is not asked for again after a no', () => {
    const ledger = open()
    prove(ledger, five, start)

    expect(ledger.trust(kind, 'no')).toEqual({ done: true })
    expect(ledger.trusts()).toEqual([])
  })
})

describe('what a ledger wrote itself', () => {
  it.each([
    ['tasks', 'task'],
    ['acts', 'act'],
    ['trusts', 'trust'],
  ])('is read again or, when somebody changed it, fails loudly: %s', (table, column) => {
    const sql = memory()
    const ledger = open(sql)
    ledger.visit('1.0.0', start, [gone(1)])
    ledger.decide(1, 'repair', start)
    ledger.act(1, take, start)
    ledger.trust(kind, 'no')
    sql.run(`UPDATE ${table} SET ${column} = '{"state":"waiting"}'`)

    expect(() => [ledger.whole(1, start), ledger.trusts()]).toThrow(
      `${column} is no JSON of its kind`,
    )
  })
})
