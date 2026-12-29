import type { Budget, MeasurementTold, Round } from '@reflex/measuring'
import type { Act } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import type { FactOfMeasurement } from './fact-at.ts'
import { Ledger } from './ledger.ts'
import type { MeasuredDecision } from './measured-tasks.ts'
import { memory } from './memory.ts'

const DAY = 86_400_000
const start = Date.parse('2026-12-01T03:00Z')

const PATH = 'opening-city-map'
const at: FactOfMeasurement = { measurement: PATH, name: 'measured' }
const agent = 'mender-1'

/** The commit of a night, by the number of that. */
const commitOf = (night: number): string => `${night.toString(16).padStart(4, '0')}c0ffee1`

/** Over its budget of 50 three times, and never twice in a row. */
const SWINGING = [40, 53, 40, 57, 40, 52, 40]

/** A project that measures one thing each night, at a commit of the evening before. */
const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify({ users: 'visits', events: {} }), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  const told: Round[] = []
  let nights = 0
  const now = (): number => start + (nights - 1) * DAY

  const act = (does: Act) => kept.actOnWhy(at, does, now())
  return {
    ...kept,
    now,
    act,
    nights: (values: readonly number[], budget: Budget | null = { atMost: 50 }): void => {
      for (const is of values) {
        nights += 1
        const its: MeasurementTold = {
          group: 'Opening',
          name: 'City map',
          measured: { is },
          unit: 'ms',
          budget,
          isMoreGood: null,
          means: null,
          how: null,
        }
        const round: Round = {
          commit: commitOf(nights),
          committed: now() - DAY / 4,
          at: now(),
          isPushed: true,
          nth: 100 + nights,
          speed: null,
          by: null,
          link: null,
          measurements: [its],
        }
        told.push(round)
        kept.takeRounds([round], now())
      }
    },
    /** Tells all nights again, in which something else was measured in its place. */
    measuresAnother: (): void => {
      const instead = told.map((round) => ({
        ...round,
        measurements: round.measurements.map((one) => ({ ...one, name: 'Line map' })),
      }))
      kept.takeRounds(instead, now())
    },
    decide: (decision: MeasuredDecision) => kept.decideMeasured(PATH, decision, now()),
    take: () => act({ does: 'take', agent }),
    done: (version: string) => act({ does: 'done', agent, version }),
    one: () => kept.measured.one(PATH, now()),
    asks: () => (kept.measured.one(PATH, now())?.measurement.asks ?? null) !== null,
    /** In which state the news has what was asked, and what it asks itself. */
    news: () => {
      const { whys, measured } = kept.news(now() - DAY, now(), 4)
      const has = Object.entries(whys).flatMap(([state, { all }]) => (all === 0 ? [] : [state]))
      return [...has, measured?.asking.all]
    },
  }
}

const swinging = () => {
  const tram = open()
  tram.nights(SWINGING)
  return tram
}

const moved = () => {
  const tram = open()
  tram.nights([20, 21, 20, 21, 20, 21, 40, 41, 40, 41, 40, 40])
  return tram
}

const DONE = { done: true }

// docs/specs/015-measurements/measurements.md, "Too close to tell"
describe('a budget that is too close to tell', () => {
  it('asks somebody, with the budget that would have held', () => {
    const { news, measured, now, asks } = swinging()

    expect(news()).toEqual([1])
    expect(asks()).toBe(true)
    expect(measured.asking(now(), 4)).toMatchObject({
      all: 1,
      first: [{ path: PATH, standing: { over: 3, of: 7, wouldHold: { atMost: 57 } } }],
    })
    expect(measured.asking(now(), 0)).toEqual({ all: 1, first: [] })
  })

  it('asks nobody any more once nobody measures it', () => {
    const { measured, now } = swinging()

    expect(measured.asking(now() + 90 * DAY, 4).all).toBe(0)
  })

  it('asks again after Later when it was over more often than then', () => {
    const { decide, nights, asks, one } = swinging()

    expect(decide('later')).toEqual(DONE)
    expect(asks()).toBe(false)
    expect(one()?.measurement.later).toBe(3)

    nights([40, 40])
    expect(asks()).toBe(false)
    nights([51])
    expect(asks()).toBe(true)
  })

  it('asks again at once when somebody takes Later back', () => {
    const { decide, asks } = swinging()
    decide('later')

    expect(decide('undo')).toEqual(DONE)
    expect(asks()).toBe(true)
  })

  it('forgets Later with another budget, for that is counted anew', () => {
    const { decide, nights, asks, one } = swinging()
    decide('later')

    nights([40, 40, 61, 40, 62, 40, 63], { atMost: 60 })

    expect(one()?.measurement).toMatchObject({ later: null, standing: { over: 3, of: 7 } })
    expect(asks()).toBe(true)
  })

  it('is a repair for an agent, with what was measured then', () => {
    const { decide, news, queue, now, untold } = swinging()

    expect(decide('budget')).toEqual(DONE)
    expect(decide('budget')).toEqual(DONE)
    expect(news()).toEqual(['waiting', 0])
    expect(queue(now()).whys).toMatchObject([
      {
        fact: at,
        value: 40,
        about: null,
        measured: {
          wants: 'budget',
          group: 'Opening',
          name: 'City map',
          unit: 'ms',
          budget: { atMost: 50 },
          wouldHold: { atMost: 57 },
          over: 3,
          of: 7,
        },
        task: { asks: 'repair', state: 'waiting' },
      },
    ])
    expect(untold()).toMatchObject([{ why: { fact: at, measured: { wants: 'budget' } } }])
  })

  it('has one task at a time, which can be taken back until an agent has it', () => {
    const { decide, take, asks } = swinging()
    decide('repair')

    expect(decide('budget')).toEqual({ refused: 'it is on the queue' })
    expect(decide('undo')).toEqual(DONE)
    expect(asks()).toBe(true)

    decide('budget')
    expect(take()).toMatchObject({ task: { state: 'in hand' }, isMeasured: true })
    expect(decide('later')).toEqual({ refused: 'an agent has it' })
    expect(decide('undo')).toEqual({ refused: 'an agent has it' })
  })

  it('is counted anew from the commit that settles it, and asks again when that did not help', () => {
    const { decide, take, done, news, nights, one, asks } = swinging()
    decide('repair')
    take()

    expect(done('1.0.4')).toEqual({
      refused: 'what was measured is repaired in a commit, such as 499aaea1c07d',
    })
    expect(done(commitOf(6).slice(0, 7))).toMatchObject({ task: { state: 'repaired' } })
    expect(one()?.measurement).toMatchObject({ state: 'within', standing: { over: 1, of: 2 } })
    expect(news()).toEqual(['answered', 0])

    nights([40, 55, 40, 56])
    expect(asks()).toBe(true)
    expect(decide('budget')).toEqual(DONE)
  })

  it('is counted from the next commit on where no round has that one yet', () => {
    const { decide, take, done, nights, one } = swinging()
    decide('budget')
    take()
    done('fedcba9')

    expect(one()?.measurement.standing).toMatchObject({ over: 0, of: 0 })
    nights([40])
    expect(one()?.measurement.standing).toMatchObject({ over: 0, of: 1 })
  })

  it('tells what was done to it', () => {
    const { decide, take, act, one } = swinging()
    decide('budget')
    take()
    act({ does: 'give back', agent, why: 'I may not.' })

    expect(one()?.history.map(({ did }) => did.does)).toEqual(['put', 'take', 'give back'])
    expect(one()?.measurement.asked?.task).toMatchObject({ state: 'waiting' })
  })
})

// docs/specs/015-measurements/measurements.md, "When it moved"
describe('a move', () => {
  it('is asked after with what it was, and its answer stands there', () => {
    const { askWhy, now, act, take, one, news } = moved()

    expect(askWhy(at, now())).toEqual(DONE)
    expect(one()?.measurement.asked).toMatchObject({
      task: { asks: 'why' },
      measured: {
        wants: 'why',
        move: {
          is: { is: 40 },
          was: { is: 20.5 },
          before: { commit: commitOf(6) },
          began: { commit: commitOf(7) },
        },
      },
    })

    take()
    expect(act({ does: 'done', agent, version: commitOf(5) })).toEqual({
      refused: 'it asks for an answer',
    })
    act({ does: 'answer', agent, words: 'The tiles are larger.' })
    expect(one()?.measurement.asked?.task).toMatchObject({ answer: 'The tiles are larger.' })
    expect(one()?.history[0]?.did).toEqual({ does: 'ask why' })
    expect(news()).toEqual(['answered', 0])
  })

  it('is no move after 14 days, nor is what never moved', () => {
    const { decideMeasured, now } = moved()

    const refused = { refused: 'it did not move in the last 14 days' }
    expect(decideMeasured(PATH, 'why', now() + 9 * DAY)).toEqual(refused)
    expect(swinging().decide('why')).toEqual(refused)
  })
})

describe('what cannot be decided', () => {
  it.each(['budget', 'repair', 'later'] as const)(
    'is refused of what is well within: %s',
    (decision) => {
      const tram = open()
      tram.nights([40, 40, 40])

      expect(tram.decide(decision)).toEqual({
        refused: 'it is not too close to its budget to tell',
      })
      expect(tram.decide('undo')).toEqual(DONE)
    },
  )

  it('ends its task also once nobody measures that any more', () => {
    const { decide, take, measuresAnother, one, done } = swinging()
    decide('budget')
    take()
    measuresAnother()

    expect(one()).toBeNull()
    expect(done(commitOf(7))).toMatchObject({ task: { state: 'repaired' } })
  })

  it('is refused of what nobody measures, and of what nobody asked', () => {
    const { decideMeasured, act, fact, now } = swinging()

    expect(decideMeasured('none', 'later', now())).toEqual({
      refused: 'nothing with this address is measured',
    })
    expect(act({ does: 'take', agent })).toEqual({ refused: 'it is not on the queue' })
    expect(fact(at, now())).toBeNull()
  })
})
