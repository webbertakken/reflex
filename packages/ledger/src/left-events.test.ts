import { Day } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { FactAt, type FactOfEvent } from './fact-at.ts'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const DAY = 86_400_000
const now = Date.parse('2026-12-26T10:20Z')
const agent = 'finder-1'

const broken = ['trip', 'fail', 'broken off'] as const
const named = (name: string, events: readonly (readonly string[])[], more: object = {}) => ({
  name,
  events,
  means: 'It is counted.',
  ...more,
})

const NAMES = {
  names: [
    named('Trips made', [['trip', 'end']]),
    named('Trips that failed', [['trip', 'fail']], { more: 'bad' }),
    named('Trips broken off', [broken], { more: 'bad' }),
    named('Trips turned back', [['trip', 'fail', 'turned back']], { more: 'bad' }),
    named('Trips that waited', [['trip', 'wait']], { more: 'bad', lasts: 'A wait' }),
    named('Lamps that broke', [['lamp', 'break']], { more: 'bad' }),
  ],
  groups: [{ name: 'Trips', means: 'All.', holds: ['Trips made'], called: ['trip', 'trips'] }],
  timings: [
    {
      name: 'A wait',
      means: 'How long.',
      unit: 'ms',
      ranges: [
        { events: [['wait', 'take', 'a minute']], upTo: 60_000 },
        { events: [['wait', 'take', 'longer']] },
      ],
      good: 1000,
      poor: 9000,
    },
  ],
}

const factOf = (event: FactOfEvent['event'], day = Day.of(new Date(now))): FactOfEvent => ({
  day,
  name: 'happened',
  event,
})

/** A project that counts its trips, of which 100 were made in the last 24 hours. */
const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  const events = {
    trip: { end: [], fail: ['broken off', 'turned back', 'lost'], wait: [] },
    lamp: { break: [] },
    wait: { take: ['a minute', 'longer'] },
  }
  ledger.publish(JSON.stringify({ users: 'visits', steps: ['/'], events }), now - 30 * DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  expect(kept.takeNames(JSON.stringify(NAMES))).toHaveProperty('events')

  const came = (event: readonly string[], times: number, moment = now) => {
    const message = { place: 'server', version: '1.0.0', by: 'person', events: [{ event, times }] }
    expect(kept.take(JSON.stringify(message), moment)).toMatchObject({ counted: true })
  }
  came(['trip', 'end'], 100)
  return {
    ...kept,
    came,
    felt: (moment = now) => kept.news(moment - DAY, moment, 4).pulse.felt,
    acts: (act: Parameters<typeof kept.actOnWhy>[1], fact = factOf(broken)) =>
      kept.actOnWhy(fact, act, now),
  }
}

// docs/specs/006-counting/pulse.md, "What needs a decision"
describe('something bad that needs a decision', () => {
  it('is what hits one in twenty of what the project is there for, and came three times', () => {
    const { came, felt } = open()
    came(broken, 4)
    expect(felt()).toEqual([])

    came(broken, 1)
    expect(felt()).toEqual([
      {
        name: 'Trips broken off',
        count: 5,
        event: broken,
        isOfVital: true,
        among: 20,
        day: Day.of(new Date(now)),
        became: null,
        left: null,
        asked: null,
      },
    ])
  })

  it('is each of them once, the most harm first, whatever stands for several', () => {
    const { came, felt } = open()
    came(broken, 20)
    came(['trip', 'fail', 'turned back'], 12)

    expect(felt().map(({ name }) => name)).toEqual(['Trips broken off', 'Trips turned back'])
  })

  it('is nothing of another kind, nothing that was only late, and not several events at once', () => {
    const { came, felt } = open()
    came(['lamp', 'break'], 50)
    came(['trip', 'wait'], 50)
    came(['trip', 'fail', 'lost'], 4)
    came(['trip', 'fail', 'turned back'], 4)

    expect(felt()).toEqual([])
  })

  it('has what somebody asked about it, on whichever day', () => {
    const { came, felt, askWhy } = open()
    came(broken, 30, now - DAY)
    came(['trip', 'end'], 10)
    askWhy(factOf(broken, Day.of(new Date(now)) - 1), now - DAY)
    came(broken, 9)

    expect(felt()).toMatchObject([
      { asked: { value: 30, about: { named: 'Trips broken off' }, task: { state: 'waiting' } } },
    ])
  })
})

// docs/specs/008-tasks/tasks.md, "Something bad"
describe('leaving something bad as it is', () => {
  it('is kept with how often it came in 24 hours, until somebody takes it back', () => {
    const { came, felt, leave, askAgain, fact } = open()
    came(broken, 20, now - DAY)
    came(broken, 9)
    expect(fact(factOf(broken), now)).toMatchObject({ bad: { lately: 9, left: null } })

    expect(leave(factOf(broken), now)).toEqual({ done: true })
    const left = { at: now, count: 9 }
    expect(felt()).toMatchObject([{ left }])
    expect(fact(factOf(broken), now)).toMatchObject({ bad: { lately: 9, left } })

    came(broken, 11)
    expect(leave(factOf(broken), now + 1)).toEqual({ done: true })
    expect(felt()).toMatchObject([{ left: { at: now + 1, count: 20 } }])

    expect(askAgain(factOf(broken))).toEqual({ done: true })
    expect(askAgain(factOf(broken))).toBeNull()
    expect(felt()).toMatchObject([{ left: null }])
  })

  it('ends once somebody wants to know why', () => {
    const { came, felt, leave, askWhy } = open()
    came(broken, 9)
    leave(factOf(broken), now)

    askWhy(factOf(broken), now)
    expect(felt()).toMatchObject([{ left: null, asked: { task: { state: 'waiting' } } }])
  })

  it('is refused of what did not come, and nothing of what nobody calls bad', () => {
    const { leave, fact } = open()

    expect(leave(factOf(broken), now)).toEqual({
      refused: 'it did not come in the last 24 hours',
    })
    expect(fact(factOf(['trip', 'end']), now)).toMatchObject({ bad: null })
  })
})

describe('the queue', () => {
  it('has how bad it is what somebody asks about, and nothing where nobody asks about that', () => {
    const { came, queue, askWhy, acts } = open()
    came(broken, 9)
    expect(queue(now).bad).toBeNull()

    askWhy(factOf(broken), now)
    expect(queue(now).bad).toMatchObject({
      vital: { counts: { group: 'Trips' } },
      felt: [{ name: 'Trips broken off', count: 9 }],
    })

    acts({ does: 'take', agent })
    acts({ does: 'answer', agent, words: 'The rails are wet.' })
    expect(queue(now).bad).toBeNull()
    expect(FactAt.address(factOf(broken))).toBe('2026-12-26/happened/trip/fail/broken%20off')
  })
})
