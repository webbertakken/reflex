import type { MeasurementTold, Round } from '@reflex/measuring'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const DAY = 86_400_000
const now = Date.parse('2026-12-29T10:00Z')

const CITY: MeasurementTold = {
  group: 'Moving a stop',
  name: 'City map, whole',
  measured: { is: 40 },
  unit: 'ms',
  budget: { atMost: 50 },
  isMoreGood: null,
  means: null,
  how: null,
}

const city = (is: number, more: Partial<MeasurementTold> = {}): MeasurementTold => ({
  ...CITY,
  measured: { is },
  ...more,
})

/** A round so many days ago, at a commit of its own. */
const round = (
  daysAgo: number,
  measurements: readonly MeasurementTold[],
  more: Partial<Round> = {},
): Round => ({
  commit: `abcdef${100 + daysAgo}`,
  committed: now - daysAgo * DAY - 3_600_000,
  at: now - daysAgo * DAY,
  isPushed: true,
  nth: null,
  speed: null,
  by: null,
  link: null,
  measurements,
  ...more,
})

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify({ users: 'visits', events: {} }), now)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  return {
    ...kept,
    states: (...rounds: readonly Round[]) => {
      const outcome = kept.takeRounds(rounds, now)
      if (!('taken' in outcome)) return outcome
      return outcome.taken.map(({ was, state }) => [was, state])
    },
    values: (nth = 0) =>
      kept.rounds.of(kept.rounds.all()[nth]?.number ?? 0, 400).map(({ measured }) => measured),
  }
}

const unbudgeted = (is: number, isMoreGood: boolean | null) =>
  city(is, { budget: null, isMoreGood })

const named = (group: string, name: string) => city(4, { group, name })

// docs/specs/015-measurements/measurements.md
describe('what the makers measure', () => {
  it('is there with its first round, and tells where it stands with each', () => {
    const ledger = open()
    const means = 'The longest the page stands still.'
    const how = 'yarn measure:map'

    expect(ledger.takeRounds([round(3, [city(40, { means, how })])], now)).toEqual({
      toTell: false,
      taken: [
        {
          group: 'Moving a stop',
          name: 'City map, whole',
          path: 'moving-a-stop-city-map-whole',
          state: 'within',
          was: null,
        },
      ],
    })
    expect(ledger.states(round(2, [city(60)]))).toEqual([['within', 'over once']])
    expect(ledger.states(round(1, [city(60)]), round(0, [city(61)]))).toEqual([
      ['over once', 'over'],
    ])
    expect(ledger.rounds.all()).toMatchObject([{ unit: 'ms', means, how, last: now }])
  })

  it('stands in the order of its commits, whenever it was measured', () => {
    const ledger = open()

    ledger.takeRounds([round(0, [city(60)]), round(4, [city(40)])], now)
    ledger.takeRounds([round(2, [city(50)], { at: now })], now)

    expect(ledger.values()).toEqual([{ is: 40 }, { is: 50 }, { is: 60 }])
  })

  it('has rounds of one commit in the order in which they were measured', () => {
    const ledger = open()
    const { commit, committed } = round(2, [])

    ledger.takeRounds([round(1, [city(60)], { commit, committed })], now)
    ledger.takeRounds([round(2, [city(40)], { commit, committed })], now)

    expect(ledger.values()).toEqual([{ is: 40 }, { is: 60 }])
  })

  it('takes the same round again in the place of the one before', () => {
    const ledger = open()
    const other = city(8, { name: 'Line map, whole' })

    ledger.takeRounds([round(1, [city(60), other]), round(0, [city(60)])], now)
    expect(ledger.states(round(1, [city(40)]))).toEqual([['over', 'over once']])

    expect(ledger.values(0)).toEqual([{ is: 40 }, { is: 60 }])
    expect(ledger.rounds.all()).toHaveLength(1)
  })

  it('keeps bounds, and budgets of both kinds', () => {
    const ledger = open()

    ledger.takeRounds(
      [
        round(3, [city(0, { measured: { under: 50 } })]),
        round(2, [city(0, { measured: { over: 50 } })]),
        round(1, [city(60, { budget: { atLeast: 70 } })]),
        round(0, [city(60, { budget: null })]),
      ],
      now,
    )

    expect(ledger.values()).toEqual([{ under: 50 }, { over: 50 }, { is: 60 }, { is: 60 }])
    const [{ number } = { number: 0 }] = ledger.rounds.all()
    expect(ledger.rounds.of(number, 2)).toMatchObject([
      { budget: { atLeast: 70 }, isPushed: true, speed: null },
      { budget: null },
    ])
  })

  it('counts for nothing where its commit is not pushed', () => {
    const ledger = open()
    const mine = { isPushed: false, speed: 0.9 }

    ledger.takeRounds([round(2, [city(60)]), round(1, [city(60)], mine)], now)

    expect(ledger.states(round(0, [city(60)], mine))).toEqual([['over once', 'over once']])
    expect(ledger.values()).toHaveLength(3)
  })

  it('knows between which rounds it went over its budget', () => {
    const ledger = open()
    ledger.takeRounds(
      [40, 41, 42, 43, 60, 61].map((is, nth) => round(5 - nth, [city(is)])),
      now,
    )

    const [{ standing, number } = { standing: null, number: 0 }] = ledger.rounds.all()
    const [before, first] = ledger.rounds.of(number, 3)
    expect(standing).toMatchObject({
      spell: { before: { commit: before?.commit }, began: { round: first?.round }, ended: null },
    })

    const always = open()
    always.takeRounds([round(1, [city(60)]), round(0, [city(60)])], now)
    expect(always.rounds.all()[0]?.standing).toMatchObject({
      spell: { before: null, began: { round: 1 } },
    })
  })

  it('knows which way is good without a budget', () => {
    const ledger = open()
    const rounds = Array.from({ length: 20 }, (_, nth) =>
      round(20 - nth, [unbudgeted(nth < 10 ? 40 : 80, nth === 0 ? false : null)]),
    )

    expect(ledger.states(...rounds)).toEqual([[null, 'worse']])
    expect(ledger.states(round(0, [unbudgeted(80, true)]))).toEqual([['worse', 'kept']])
  })

  it('has an address however long its name is', () => {
    const { takeRounds, rounds } = open()
    const long = city(40, { name: 'a'.repeat(80) })

    takeRounds([round(1, [CITY, long, { ...long, name: `${long.name}!` }])], now)

    const paths = rounds.all().map(({ path }) => path)
    const path = `moving-a-stop-${long.name}`
    expect(paths).toEqual(['moving-a-stop-city-map-whole', path, `${path}-2`])
  })

  it('has an address that no other one has', () => {
    const ledger = open()
    ledger.takeRounds(
      [
        round(0, [
          named('Zoom', '100%'),
          named('Zoom 100', '!'),
          named('Zoom', '100'),
          named('?', '!'),
        ]),
      ],
      now,
    )

    expect(ledger.rounds.all().map(({ path }) => path)).toEqual([
      'zoom-100',
      'zoom-100-2',
      'zoom-100-3',
      'measurement',
    ])
  })
})

describe('rounds that cannot be taken', () => {
  it('tell a measurement in another unit, or without one', () => {
    const ledger = open()
    ledger.takeRounds([round(2, [city(4, { unit: null })]), round(1, [city(4)])], now)

    expect(ledger.takeRounds([round(0, [city(4, { unit: 's' })])], now)).toEqual({
      refused: 'Moving a stop, City map, whole is told in ms, and not in s',
    })
    const other = { name: 'Line map' }
    const both = [round(1, [city(4, other)]), round(0, [city(4, { ...other, unit: 's' })])]
    expect(ledger.takeRounds(both, now)).toHaveProperty('refused')
    expect(ledger.rounds.all()).toHaveLength(1)
  })

  it('are still to come', () => {
    expect(open().takeRounds([round(-1, [city(4)])], now)).toEqual({
      refused: 'the round of 2026-12-30T10:00:00.000Z is still to come',
    })
  })

  it('are more than a month may have', () => {
    const ledger = open()
    const many = Array.from({ length: 25 }, (_, nth) => city(4, { name: `Map ${nth}` }))
    ledger.takeRounds([round(1, many)], now)

    expect(ledger.uses(now).messages).toMatchObject({ came: 3 })
    expect(ledger.takeRounds([round(0, many)], now, 3)).toEqual({ tooMany: 'this month' })
  })
})
