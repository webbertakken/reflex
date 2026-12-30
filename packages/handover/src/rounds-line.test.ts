import type { Budget } from '@reflex/measuring'
import { describe, expect, it } from 'vitest'
import { clock, now } from './night.ts'
import { RoundsLine } from './rounds-line.ts'
import { dragging, measuring, nights, roundOf, type Nightly } from './rounds-story.ts'

const PATH = 'moving-a-stop-city-map-whole'
const UNDER = { under: 50 }

type More = Parameters<typeof measuring>[1]

/** The line of the last rounds of one that was measured each night. */
const lineOf = (its: Nightly, { last = 32, more }: { last?: number; more?: More } = {}) => {
  const one = measuring([its], more).measured.one(PATH, now)
  if (one === null) throw new Error('it is not there')
  const all = [...one.measurement.lately, ...one.apart].toSorted(
    (round, other) => round.committed - other.committed || round.at - other.at,
  )
  return RoundsLine.of(one.measurement, all.slice(-last), clock)
}

const changed = (budgets: readonly (Budget | null)[]) => {
  const ledger = measuring([])
  const rounds = budgets.map((budget, nth) =>
    roundOf(budgets.length - 1 - nth, [{ ...dragging, budget, measured: { is: 30 } }]),
  )
  ledger.takeRounds(rounds, now)
  const one = ledger.measured.one(PATH, now)
  return one && RoundsLine.of(one.measurement, one.measurement.lately, clock)
}

// docs/specs/015-measurements/measurements.md, "One measurement"
describe('the line of rounds', () => {
  it('has a dot for each round, the middle of each stretch, its budget, and where it began', () => {
    expect(lineOf({ values: [UNDER, UNDER, UNDER, 73, 75, 71] })).toEqual({
      dots: [
        { value: 50, stands: 'somewhere under' },
        { value: 50, stands: 'somewhere under' },
        { value: 50, stands: 'somewhere under' },
        { value: 73, stands: 'over' },
        { value: 75, stands: 'over' },
        { value: 71, stands: 'over' },
      ],
      middles: [
        { from: 0, to: 2, value: 50 },
        { from: 3, to: 5, value: 73 },
      ],
      budgets: [{ from: 0, to: 5, value: 50 }],
      budget: ['budget', '50 ms'],
      began: { at: 3, since: '24 December' },
      ends: ['21 December', '03:40'],
      isInTimes: false,
      says: 'over its budget in 3 of 6 rounds',
    })
  })

  it('begins a stretch at its edge where that is from before it, and does not say that it began there', () => {
    const { dots, middles, began } = lineOf(
      { values: [...nights(8, 20), ...nights(20, 80)] },
      { last: 10 },
    )

    expect(dots).toHaveLength(10)
    expect(middles).toEqual([{ from: 0, to: 9, value: 80 }])
    expect(began).toBeNull()
  })

  it('keeps a round apart that is not pushed, and counts it for nothing', () => {
    const { dots, middles, says } = lineOf(
      { values: [...nights(3, 20), 90, 20, 20] },
      { more: (ago) => ({ isPushed: ago !== 2 }) },
    )

    expect(dots.map(({ stands }) => stands)).toEqual([
      'within',
      'within',
      'within',
      'apart',
      'within',
      'within',
    ])
    expect(middles).toEqual([{ from: 0, to: 5, value: 20 }])
    expect(says).toBe('over its budget in 0 of 5 rounds')
  })

  it('has nothing but its dots while no round counts', () => {
    const { dots, middles, began, says } = lineOf(
      { values: [44] },
      { more: () => ({ isPushed: false }) },
    )

    expect(dots).toEqual([{ value: 44, stands: 'apart' }])
    expect([middles, began]).toEqual([[], null])
    expect(says).toBe('no round that counts')
  })

  it('says where it moved within its budget, for as long as that is told', () => {
    const moved = [...nights(8, 20), ...nights(5, 45)]

    expect(lineOf({ values: moved }).began).toEqual({ at: 8, since: '22 December' })
    expect(lineOf({ values: [...moved, ...nights(12, 45)] }).began).toBeNull()
  })

  it('has each budget for as long as it was', () => {
    const line = changed([{ atMost: 80 }, { atMost: 80 }, null, { atMost: 50 }, { atMost: 60 }])

    expect(line?.budgets).toEqual([
      { from: 0, to: 1, value: 80 },
      { from: 3, to: 3, value: 50 },
      { from: 4, to: 4, value: 60 },
    ])
  })

  it.each<[Partial<Nightly>, readonly [string, string] | null, string]>([
    [{ budget: { atLeast: 20 } }, ['at least', '20 ms'], 'over its budget in 0 of 1 round'],
    [
      { budget: { atLeast: 4000 }, unit: 'drawings a second' },
      ['at least', '4,000'],
      'over its budget in 1 of 1 round',
    ],
    [{ budget: null }, null, '1 round, without a budget'],
  ])('names what is allowed as far as there is room: %j', (its, budget, says) => {
    const line = lineOf({ values: [44], ...its })

    expect([line.budget, line.says]).toEqual([budget, says])
  })

  it('knows a value that is only known to be over something', () => {
    const { dots } = lineOf({ values: [{ over: 90 }], budget: { atLeast: 20 } })

    expect(dots).toEqual([{ value: 90, stands: 'somewhere over' }])
  })

  it.each<[Partial<Nightly>, boolean]>([
    [{ values: [40, 250] }, false],
    [{ values: [40, 251] }, true],
    [{ values: [10, 10, 60], budget: null }, true],
    [{ values: [10, 10, 40], budget: null }, false],
    [{ values: [0, 0, 60], budget: null }, false],
  ])('counts in times once the highest is over five times the budget: %j', (its, isInTimes) => {
    expect(lineOf({ values: [], ...its }).isInTimes).toBe(isInTimes)
  })
})
