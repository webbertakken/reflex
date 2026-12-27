import { describe, expect, it } from 'vitest'
import { SharedNumber } from './shared-number.ts'
import { Tally } from './tally.ts'

/** A repository's number, as good as drawn by lot, and always the same for the same repository. */
const numberOf = (repository: number): SharedNumber => {
  const once = Math.imul(repository ^ (repository >>> 16), 0x85_eb_ca_6b)
  const twice = Math.imul(once ^ (once >>> 13), 0xc2_b2_ae_35)
  return (((twice ^ (twice >>> 16)) >>> 0) % SharedNumber.last) + 1
}

/** The month in which the repositories from the one up to the other were seen. */
const month = (from: number, to: number, places: number) =>
  Tally.of(
    places,
    Array.from({ length: to - from }, (_, index) => numberOf(from + index)),
  )

/** How many of the places are in use on average, once this many repositories have each taken one. */
const inUse = (repositories: number, places: number) => 1 - (1 - 1 / places) ** repositories

/** What somebody who gives a repository this chance makes of it, on finding its place in use. */
const suspicion = (chance: number, share: number) => chance / (chance + (1 - chance) * share)

const full = Tally.of(8, [1, 2, 3, 4, 5, 6, 7, 8])

describe('Tally.of', () => {
  // Fixed for good: it is kept like this, and a month is compared with the next one for years.
  it('is one bit for each place, and folds the numbers onto its places', () => {
    expect(Tally.of(16, [1, 2, 16])).toEqual(new Uint8Array([0b0000_0011, 0b1000_0000]))
    expect(Tally.of(16, [17, 16_384])).toEqual(Tally.of(16, [1, 16]))
    expect(Tally.of(16_384, [])).toHaveLength(2048)
  })
})

describe('Tally.add', () => {
  it('takes the place of a number', () => {
    expect(Tally.add(Tally.of(1024, [7]), 1031)).toEqual(Tally.of(1024, [7]))
    expect(Tally.add(Tally.of(1024, [7]), 900)).toEqual(Tally.of(1024, [7, 900]))
    expect(Tally.add(Tally.of(1024, [7]), 8)).toEqual(Tally.of(1024, [7, 8]))
  })

  it('gives the same tally back when the place is taken, so that nothing has to be written', () => {
    const tally = Tally.of(1024, [7])

    expect(Tally.add(tally, 1031)).toBe(tally)
  })

  it('leaves the tally that it was given as it is', () => {
    const tally = Tally.of(1024, [7])
    Tally.add(tally, 900)

    expect(tally).toEqual(Tally.of(1024, [7]))
  })
})

describe('Tally.repositories', () => {
  it('counts nobody in an empty tally', () => {
    expect(Tally.repositories(Tally.of(1024, []))).toBe(0)
  })

  it('counts a repository once, however often it is seen', () => {
    expect(Tally.of(1024, [7, 7, 7])).toEqual(Tally.of(1024, [7]))
  })

  // counting.md, "A small crowd": the table says how far off a count is.
  it.each([
    [200, 512, 0.1],
    [1000, 2048, 0.05],
    [10_000, 16_384, 0.02],
  ])('tells %i repositories from how full %i places are', (repositories, places, off) => {
    const told = Tally.repositories(month(0, repositories, places))

    expect(told).toBeGreaterThan(repositories * (1 - off))
    expect(told).toBeLessThan(repositories * (1 + off))
  })

  it('cannot tell from a tally that is full', () => {
    expect(Tally.repositories(full)).toBeNull()
  })
})

describe('Tally.inEvery', () => {
  it('tells how many repositories were seen in both of two months', () => {
    const stayed = Tally.inEvery([month(0, 10_000, 16_384), month(500, 10_600, 16_384)])

    expect(stayed).toBeGreaterThan(9500 * 0.98)
    expect(stayed).toBeLessThan(9500 * 1.02)
  })

  it('tells how many repositories were seen in each of three months', () => {
    const inARow = Tally.inEvery([
      month(0, 10_000, 16_384),
      month(500, 10_600, 16_384),
      month(1000, 11_200, 16_384),
    ])

    expect(inARow).toBeGreaterThan(9000 * 0.97)
    expect(inARow).toBeLessThan(9000 * 1.03)
  })

  it('compares months of different sizes at the smaller one', () => {
    const stayed = Tally.inEvery([month(0, 1000, 2048), month(100, 3000, 4096)])

    expect(stayed).toBeGreaterThan(900 * 0.85)
    expect(stayed).toBeLessThan(900 * 1.15)
  })

  it('cannot tell when one of the months is full', () => {
    expect(Tally.inEvery([full, Tally.of(8, [1])])).toBeNull()
  })
})

describe('Tally.moves', () => {
  it('tells how many repositories came and how many went', () => {
    const moves = Tally.moves(month(0, 10_000, 16_384), month(500, 10_600, 16_384))

    expect(moves?.onboarded).toBeGreaterThan(600 * 0.85)
    expect(moves?.onboarded).toBeLessThan(600 * 1.15)
    expect(moves?.offboarded).toBeGreaterThan(500 * 0.85)
    expect(moves?.offboarded).toBeLessThan(500 * 1.15)
  })

  it('finds nobody gone when the same repositories are seen again', () => {
    const moves = Tally.moves(month(0, 1000, 2048), month(0, 1000, 4096))

    expect(moves?.onboarded).toBeCloseTo(0)
    expect(moves?.offboarded).toBeCloseTo(0)
  })

  it('cannot tell when a month is full', () => {
    expect(Tally.moves(Tally.of(8, [1]), full)).toBeNull()
  })
})

describe('Tally.placesFor', () => {
  it.each([
    [0, 8],
    [200, 512],
    [1000, 2048],
    [5000, 8192],
    [10_000, 16_384],
    [1_000_000, 16_384],
  ])('gives %i repositories %i places', (repositories, places) => {
    expect(Tally.placesFor(repositories)).toBe(places)
  })

  // counting.md, "A small crowd": the count of one month sets the places of the next.
  it('follows the crowd of the month before', () => {
    expect(Tally.placesAfter(month(0, 1000, 8192))).toBe(2048)
    expect(Tally.placesAfter(month(0, 1000, 512))).toBe(2048)
  })

  it('makes far more room after a month that was full', () => {
    expect(Tally.placesAfter(full)).toBe(32)
  })

  it('leaves a suspicion a suspicion, from the third repository on', () => {
    const crowds = Array.from({ length: 11_000 }, (_, index) => index + 3)

    const worst = Math.max(
      ...crowds.map((crowd) => suspicion(0.1, inUse(crowd, Tally.placesFor(crowd)))),
    )

    expect(worst).toBeLessThan(0.28)
  })
})
