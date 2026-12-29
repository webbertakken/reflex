import { describe, expect, it } from 'vitest'
import type { Budget, Measured } from './measured.ts'
import { Standing, type InRound, type State } from './standing.ts'

const DAY = 86_400_000

const nights = (
  all: readonly (number | Measured)[],
  { budget = { atMost: 50 }, speed = null }: Partial<Pick<InRound, 'budget' | 'speed'>> = {},
): readonly InRound[] =>
  all.map((one, nth) => ({
    at: nth * DAY,
    measured: typeof one === 'number' ? { is: one } : one,
    budget,
    speed,
  }))

const many = (count: number, is: number): readonly number[] =>
  Array.from({ length: count }, () => is)

/** Where it stands so many days after its last round. */
const stateOf = (rounds: readonly InRound[], days = 0): State =>
  Standing.state(Standing.of(rounds, { isMoreGood: null }), (rounds.length - 1 + days) * DAY)

const of = (rounds: readonly InRound[], isMoreGood: boolean | null = null): Standing =>
  Standing.of(rounds, { isMoreGood })

const startsOf = (...values: readonly number[]) =>
  of(nights(values)).stretches.map(({ from }) => from)

// docs/specs/015-measurements/measurements.md, "When it is over its budget"
describe('where a measurement stands', () => {
  it('is within its budget, or only kept without one', () => {
    expect(stateOf(nights([40]))).toBe('within')
    expect(stateOf(nights([40], { budget: null }))).toBe('kept')
  })

  it('is over once, then over', () => {
    expect(stateOf(nights([...many(10, 40), 60]))).toBe('over once')
    expect(stateOf(nights([...many(10, 40), 60, 60]))).toBe('over')
    expect(stateOf(nights([...many(10, 40), 60, 60, 40]))).toBe('over')
  })

  it('is too close to tell when chance has it over in three of the last twenty', () => {
    const swinging = [40, 40, 53, 40, 40, 40, 57, 40, 40, 40, 40, 52, 40]

    expect(stateOf(nights(swinging))).toBe('too close')
    expect(stateOf(nights([...swinging, ...many(20, 40)]))).toBe('within')
    expect(of(nights(swinging))).toMatchObject({ over: 3, of: 13, wouldHold: { atMost: 57 } })
  })

  it('counts anew from what settled it on', () => {
    const swinging = nights([40, 53, 40, 57, 40, 52, 40, 40, 55])
    const since = (settledFrom: number) => Standing.of(swinging, { isMoreGood: null, settledFrom })

    expect(since(0)).toMatchObject({ over: 4, of: 9, wouldHold: { atMost: 57 } })
    expect(since(7)).toMatchObject({ over: 1, of: 2, wouldHold: null })
    expect(since(9)).toMatchObject({ over: 0, of: 0, wouldHold: null })
  })

  it('says how many times its budget it is, by the middle of the rounds since it began', () => {
    expect(of(nights([40, 40, 40, 60, 75, 90, 40]))).toMatchObject({ timesBudget: 1.5 })
    expect(of(nights([40, 35, 30, 70], { budget: { atLeast: 50 } }))).toMatchObject({
      timesBudget: 0.7,
    })
    expect(of(nights([5, 6], { budget: { atMost: 0 } }))).toMatchObject({ timesBudget: null })
    expect(of(nights([60, 60, 60, 40], { budget: null }))).toMatchObject({ timesBudget: null })
    const once = nights([60, 60, 60, 60, 60]).map((one, nth) =>
      nth === 3 ? { ...one, budget: null } : one,
    )
    expect(of(once)).toMatchObject({ timesBudget: 1.2 })
  })

  it('counts the rounds since its repair, and says whether it is back', () => {
    const rounds = nights([40, 40, 40, 60, 60, 60, 40, 60, 60, 60])
    const since = (repairedFrom: number) =>
      Standing.of(rounds, { isMoreGood: null, repairedFrom }).repair

    expect(of(rounds).repair).toEqual({ rounds: 0, over: 0, isBack: false })
    expect(since(10)).toEqual({ rounds: 0, over: 0, isBack: false })
    expect(since(9)).toEqual({ rounds: 1, over: 1, isBack: false })
    expect(since(6)).toEqual({ rounds: 4, over: 3, isBack: true })
    expect(since(0)).toMatchObject({ isBack: true })
    expect(Standing.of([], { isMoreGood: null, repairedFrom: 0 }).repair).toMatchObject({
      isBack: false,
    })
  })

  it('is back for two weeks after the proof', () => {
    const mended = nights([...many(10, 40), ...many(6, 60), 40, 40])

    expect(stateOf(mended)).toBe('back')
    expect(stateOf(mended, 13)).toBe('back')
    expect(stateOf(mended, 14)).toBe('within')
    expect(of(mended)).toMatchObject({ mendedAt: 17 * DAY, over: 0, of: 2 })
  })

  it('is worse for two weeks after it moved within its budget', () => {
    const moved = nights([...many(10, 20), ...many(8, 40)])

    expect(stateOf(moved)).toBe('worse')
    expect(stateOf(moved, 7)).toBe('within')
    expect(of(moved).moved).toEqual({
      at: 10 * DAY,
      was: { is: 20 },
      is: { is: 40 },
      isWorse: true,
    })
    expect(stateOf(nights([...many(10, 40), ...many(8, 20)]))).toBe('within')
  })
})

const worse = (all: readonly number[], budget: Budget | null, isMoreGood: boolean | null = null) =>
  of(nights(all, { budget }), isMoreGood).moved?.isWorse

describe('which way is worse', () => {
  const [less, more] = [
    [...many(10, 80), ...many(8, 60)],
    [...many(10, 60), ...many(8, 80)],
  ]
  it('is what its budget says', () => {
    expect(worse(less, { atLeast: 50 }, false)).toBe(true)
    expect(worse(more, { atLeast: 50 })).toBe(false)
    expect(worse(more, { atMost: 90 }, true)).toBe(true)
  })

  it('is what its makers said without one, or nobody knows it', () => {
    expect(worse(less, null, true)).toBe(true)
    expect(worse(less, null, false)).toBe(false)
    expect(worse(less, null)).toBeNull()
    expect(stateOf(nights(less, { budget: null }))).toBe('kept')
  })
})

const holds = (all: readonly number[], budget: Budget) => of(nights(all, { budget })).wouldHold

describe('the budget that would have held', () => {
  it('held nineteen of twenty rounds, in two figures', () => {
    const swinging = [2500, 3412, 2500, 2500, 3900, 2500, 2500, 3204, 2500, 2500]
    const twenty = [...swinging, ...many(10, 2500)]

    expect(holds(twenty, { atMost: 3000 })).toEqual({ atMost: 3500 })
    expect(holds(swinging, { atMost: 3000 })).toEqual({ atMost: 3900 })
  })

  it('is less where more is good', () => {
    const swinging = [0.92, 0.417, 0.92, 0.92, 0.45, 0.92, 0.92, 0.48, 0.92, 0.92]

    expect(holds(swinging, { atLeast: 0.5 })).toEqual({ atLeast: 0.41 })
    expect(holds([9, 0, 9, 9, 0, 9, 9, 0, 9, 9], { atLeast: 5 })).toEqual({ atLeast: 0 })
  })

  it('is judged anew once the budget is another', () => {
    const swinging = [40, 40, 53, 40, 40, 40, 57, 40, 40, 40, 40, 52, 40]
    const rounds = [
      ...nights(swinging),
      ...nights([55, 40], { budget: { atMost: 60 } }).map((one, nth) => ({
        ...one,
        at: (13 + nth) * DAY,
      })),
    ]

    expect(stateOf(rounds)).toBe('within')
    expect(of(rounds)).toMatchObject({ over: 0, of: 2, wouldHold: null })
  })
})

describe('what else the rounds of a measurement tell', () => {
  it('is how far it swings while nothing moves', () => {
    expect(of(nights([...many(10, 20), 40, 44, 40, 44, 40, 44, 40, 44])).swing).toBeCloseTo(1.1)
    expect(of(nights([20])).swing).toBeNull()
  })

  it('is whether the machine explains that it is over', () => {
    const rounds = nights([40, 60, 40, 60, 40, 60, 40, 60, 40, 60, 40]).map((round, nth) => ({
      ...round,
      speed: nth % 2 === 1 ? 0.4 : 0.9,
    }))

    expect(of(rounds).machine).toEqual({ slower: { over: 5, of: 5 }, faster: { over: 0, of: 6 } })
  })

  it('is one stretch from the first round over, for as long as it is over', () => {
    const nearly = nights([...many(8, 10), 45, 46, ...many(6, 70), 40, ...many(3, 120)])

    expect(of(nearly).stretches).toEqual([
      { from: 0, to: 9, middle: { is: 10 } },
      { from: 10, to: 19, middle: { is: 70 } },
    ])
    expect(of(nearly).moved).toMatchObject({ at: 10 * DAY, was: { is: 10 }, is: { is: 70 } })
    expect(of(nights(many(4, 70))).stretches).toEqual([{ from: 0, to: 3, middle: { is: 70 } }])
  })

  it('has what was before that in stretches too, but for one that is too short', () => {
    expect(startsOf(...many(8, 10), 30, 30, ...many(6, 70))).toEqual([0, 10])
    expect(startsOf(...many(8, 10), ...many(6, 30), ...many(6, 70))).toEqual([0, 8, 14])
  })

  it('looks for moves in the last sixty rounds alone', () => {
    const long = of(nights([...many(30, 20), ...many(65, 40)]))

    expect(long.stretches).toEqual([{ from: 35, to: 94, middle: { is: 40 } }])
    expect(long.moved).toBeNull()
  })
})

describe('no round at all', () => {
  it('tells nothing', () => {
    const none = of([])

    expect(none).toMatchObject({ budget: null, isOverNow: false, swing: null, of: 0 })
    expect(Standing.state(none, 0)).toBe('kept')
  })
})
