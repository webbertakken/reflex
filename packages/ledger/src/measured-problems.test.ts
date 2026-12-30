import type { MeasurementTold, Round } from '@reflex/measuring'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const DAY = 86_400_000
const start = Date.parse('2026-12-01T03:00Z')

const GROUP = 'Moving a stop'
const [WHOLE, NEAR] = ['City map, whole', 'City map, near']

/** The commit of a night, by the number of that. */
const commitOf = (night: number): string => `${night.toString(16).padStart(4, '0')}c0ffee1`

const told = (is: number, name = WHOLE, group = GROUP): MeasurementTold => ({
  group,
  name,
  measured: { is },
  unit: 'ms',
  budget: { atMost: 50 },
  isMoreGood: null,
  means: null,
  how: 'yarn measure:map',
})

/** A project that measures each night, at a commit of the evening before. */
const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify({ users: 'visits', events: {} }), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  let nights = 0
  const now = (): number => start + (nights - 1) * DAY

  const night = (measurements: readonly MeasurementTold[], after = 0): boolean => {
    nights += 1
    const round: Round = {
      commit: commitOf(nights),
      committed: now() - DAY / 4,
      at: now(),
      isPushed: true,
      nth: 100 + nights,
      speed: null,
      by: null,
      link: null,
      measurements,
    }
    const outcome = kept.takeRounds([round], now() + after)
    if (!('taken' in outcome)) throw new Error('it was not taken')
    return outcome.toTell
  }

  return {
    ...kept,
    now,
    night,
    /** Nights in which one measurement was as much as each of these. */
    nights: (...values: readonly number[]): void => {
      for (const is of values) night([told(is)])
    },
    /** An agent says which commit holds the repair, right after the last night. */
    repairs: (commit: string, number = 1) => {
      kept.decide(number, 'repair', now())
      kept.act(number, { does: 'take', agent: 'mender' }, now())
      return kept.act(number, { does: 'done', agent: 'mender', version: commit }, now())
    },
    standing: (number = 1) => kept.problem(number)?.standing,
    /** The state in which the news has each problem. */
    news: (at = now()) =>
      Object.entries(kept.news(0, at, 9).problems).flatMap(([state, { first }]) =>
        first.map(({ number }) => [state, number]),
      ),
  }
}

// docs/specs/015-measurements/measurements.md, "One problem"
describe('a group that is over its budget', () => {
  it('is a problem from its second round over on, and says how far it is over', () => {
    const { nights, night, problem, news, happened } = open()
    nights(40, 40, 40, 75)
    expect(problem(1)).toBeNull()

    expect(night([told(75)])).toBe(false)
    expect(news()).toEqual([['new', 1]])
    expect(happened(0)).toMatchObject({ came: 1 })
    expect(problem(1)).toMatchObject({
      place: 'measured',
      step: GROUP,
      first: start + 4 * DAY,
      sentence: { means: 'Moving a stop takes 1.5 times its budget.', owner: 'project' },
      standing: { state: 'new' },
      measured: {
        isOpen: true,
        over: [
          {
            name: WHOLE,
            standing: { spell: { before: { nth: 103 }, began: { nth: 104 }, told: { nth: 105 } } },
          },
        ],
      },
    })
  })

  it('is not closed by a person, for its rounds tell when it is over', () => {
    const { nights, decide, now } = open()
    nights(40, 40, 40, 75, 75)

    expect(decide(1, 'close', now())).toEqual({ refused: 'its rounds tell when it is over' })
  })

  it('is one problem for all of its measurements, and another group has its own', () => {
    const { night, problem } = open()
    const other = (is: number) => told(is, WHOLE, 'Opening')
    for (const [whole, near, opening] of [
      [40, 40, 40],
      [40, 40, 40],
      [40, 40, 40],
      [60, 40, 60],
      [60, 60, 60],
      [60, 90, 60],
    ] as const) {
      night([told(whole), told(near, NEAR), other(opening)])
    }

    expect(problem(1)).toMatchObject({
      sentence: { means: 'Moving a stop takes 1.5 times its budget.' },
      measured: { over: [{ name: WHOLE }, { name: NEAR }] },
    })
    expect(problem(2)).toMatchObject({ step: 'Opening' })
    expect(problem(3)).toBeNull()
  })

  it('is found by its name, waits after every error, and is over once nobody measures it', () => {
    const { nights, find, news, now } = open()
    nights(60, 60)

    expect(find(['stop'], now(), 9).problems).toMatchObject({
      all: 1,
      first: [{ number: 1, rate: { errors: 0 } }],
    })
    expect(news(now() + 89 * DAY)).toEqual([['new', 1]])
    expect(news(now() + 90 * DAY)).toEqual([])
  })

  it('ends by itself, and comes back with its number', () => {
    const { nights, news, problem } = open()
    nights(40, 40, 40, 60, 60, 60, 60, 60, 60, 40, 40)
    expect(news()).toEqual([])
    expect(problem(1)?.measured).toMatchObject({ isOpen: false, over: [{ name: WHOLE }] })

    nights(40, 40, 40, 60, 60, 60)
    expect(news()).toEqual([['new', 1]])
  })

  it('is none where history ends within the budget, or two weeks ago', () => {
    const { night, nights, problem } = open()
    night([told(60)], 15 * DAY)
    night([told(60)], 15 * DAY)
    expect(problem(1)).toBeNull()

    nights(60)
    expect(problem(1)).not.toBeNull()
  })

  it('is told of in what happened, beside the problems of errors', () => {
    const { nights, happenedThere, now, whole } = open()
    nights(60, 60)

    expect(happenedThere(now()).problems).toMatchObject([{ number: 1, step: GROUP }])
    expect(whole(1, now())).toMatchObject({ problem: { number: 1, hours: {} }, history: [] })
  })
})

// The same, "When it is mended"
describe('the repair of what was over its budget', () => {
  it('is proven by enough rounds of that commit and of later ones', () => {
    const { nights, repairs, standing, news } = open()
    nights(40, 40, 40, 60, 60, 60, 60)
    repairs(commitOf(8).slice(0, 7))
    expect(standing()).toEqual({ state: 'repaired' })
    expect(news()).toEqual([['repaired', 1]])

    nights(40)
    expect(standing()).toMatchObject({ state: 'being proven', runs: 1, needed: 3, thirds: 1 })
    nights(40, 40)
    expect(standing()).toMatchObject({ state: 'proven', expected: 3 })
    expect(news()).toEqual([['proven', 1]])
    nights(40, 60)
    expect(standing()).toMatchObject({ state: 'proven' })
  })

  it('counts a round of its commit that came before it was named', () => {
    const { nights, repairs, standing } = open()
    nights(40, 40, 40, 60, 60, 60, 60, 60, 60, 40)
    repairs(commitOf(10))

    expect(standing()).toMatchObject({ state: 'being proven', runs: 1, needed: 2 })
  })

  it('waits for commits of after it was named, while no round has its commit', () => {
    const { nights, repairs, standing } = open()
    nights(40, 40, 40, 60, 60, 60, 60)
    repairs('abcdef1234')
    nights(40)

    expect(standing()).toMatchObject({ state: 'being proven', runs: 1 })
  })

  it('does not hold once it is over for longer than chance explains', () => {
    const { nights, repairs, standing, news, decide, now } = open()
    nights(40, 40, 40, 60, 60, 60, 60)
    repairs(commitOf(8))
    nights(60)
    expect(standing()).toMatchObject({ state: 'being proven', runs: 0 })

    nights(60)
    expect(standing()).toMatchObject({ state: 'back', came: 2 })
    expect(news()).toEqual([['back', 1]])
    decide(1, 'repair', now())
    expect(news()).toEqual([['waiting', 1]])
  })

  it('does not hold when it comes back after the proof', () => {
    const { nights, repairs, standing, news } = open()
    nights(40, 40, 40, 60, 60, 60, 60)
    repairs(commitOf(8))
    nights(40, 40, 40, 40, 60, 60)

    expect(standing()).toMatchObject({ state: 'back', came: 2 })
    expect(news()).toEqual([['back', 1]])
  })

  it('is proven once each of its measurements is', () => {
    const { night, repairs, standing } = open()
    for (const [whole, near] of [
      [40, 40],
      [40, 40],
      [40, 40],
      [60, 60],
      [60, 60],
      [60, 60],
      [60, 40],
      [60, 60],
    ] as const) {
      night([told(whole), told(near, NEAR)])
    }
    repairs(commitOf(9))
    night([told(40)])
    expect(standing()).toMatchObject({ state: 'being proven', runs: 0 })
    night([told(40), told(40, NEAR)])
    expect(standing()).toMatchObject({ state: 'being proven', runs: 1 })
    for (let nth = 0; nth < 6; nth += 1) night([told(40), told(40, NEAR)])

    expect(standing()).toMatchObject({ state: 'proven' })
  })

  it('is a commit, and no number of a version', () => {
    const { nights, repairs } = open()
    nights(60, 60)

    expect(repairs('4.8.1')).toHaveProperty('refused')
  })

  it('goes onto the queue by itself once five of its kind held', () => {
    const { night, nights, repairs, standing, trust, trusts } = open()
    const group = (nth: number, is: number) => told(is, WHOLE, `Step ${nth}`)
    for (let nth = 1; nth <= 5; nth += 1) {
      for (const is of [60, 60, 60, 60]) night([group(nth, is)])
      repairs('abcdef1234', nth)
      for (const is of [40, 40, 40]) night([group(nth, is)])
      expect(standing(nth)).toMatchObject({ state: 'proven' })
    }
    expect(trusts()).toEqual([{ kind: 'over its budget', held: 5 }])
    trust('over its budget', 'yes')

    nights(60)
    expect(night([told(60)])).toBe(true)
    expect(standing(6)).toEqual({ state: 'waiting' })
  })

  it('goes onto the queue by itself with autofix, once', () => {
    const { night, nights, now, project, standing, turnAutofix } = open()
    turnAutofix('on', start)
    nights(60)

    expect(night([told(60)])).toBe(true)
    expect(standing()).toEqual({ state: 'waiting' })
    expect(night([told(60)])).toBe(false)
    expect(project(now(), 12).autofix).toMatchObject({ open: 0 })
  })

  it('goes there as well when it was over its budget before autofix', () => {
    const { nights, now, project, standing, turnAutofix } = open()
    nights(60, 60)
    expect(project(now(), 12).autofix).toMatchObject({ since: null, open: 1 })

    turnAutofix('on', now())
    expect(standing()).toEqual({ state: 'waiting' })
  })

  it('says nothing more once its rounds were told again within the budget', () => {
    const { nights, repairs, standing, takeRounds, problem, now } = open()
    nights(60, 60)
    repairs(commitOf(3))
    const again = [1, 2].map((nth): Round => ({
      commit: commitOf(nth),
      committed: start + (nth - 1) * DAY - DAY / 4,
      at: start + (nth - 1) * DAY,
      isPushed: true,
      nth: 100 + nth,
      speed: null,
      by: null,
      link: null,
      measurements: [told(40)],
    }))
    takeRounds(again, now())

    expect(problem(1)?.measured).toEqual({ over: [], isOpen: false, furthest: null })
    expect(standing()).toEqual({ state: 'repaired' })
  })
})
