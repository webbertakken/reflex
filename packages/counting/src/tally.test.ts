import { describe, expect, it } from 'vitest'
import { Tally } from './tally.ts'

/** How many of `places` are in use on average, once this many projects have each taken one. */
const inUse = (projects: number, places: number) => places * (1 - (1 - 1 / places) ** projects)

/** What somebody who gives a project this chance to be in the tally makes of it, on finding its place in use. */
const suspicion = (chance: number, share: number) => chance / (chance + (1 - chance) * share)

describe('Tally.projects', () => {
  it('counts nobody in an empty tally', () => {
    expect(Tally.projects({ places: 1024, used: 0 })).toBeCloseTo(0)
  })

  it.each([
    [200, 512],
    [1000, 2048],
    [10_000, 16_384],
  ])('tells %i projects from how full %i places are', (projects, places) => {
    expect(Tally.projects({ places, used: inUse(projects, places) })).toBeCloseTo(projects, -1)
  })

  it('cannot tell from a tally that is full', () => {
    expect(Tally.projects({ places: 8, used: 8 })).toBeNull()
  })
})

describe('Tally.moves', () => {
  it('tells how many projects came and how many went', () => {
    const places = 16_384
    const [stayed, went, came] = [9500, 500, 600]

    const moves = Tally.moves({
      places,
      before: inUse(stayed + went, places),
      after: inUse(stayed + came, places),
      either: inUse(stayed + went + came, places),
    })

    expect(moves?.onboarded).toBeCloseTo(came, 0)
    expect(moves?.offboarded).toBeCloseTo(went, 0)
  })

  it('cannot tell when the two months together fill the tally', () => {
    expect(Tally.moves({ places: 8, before: 6, after: 6, either: 8 })).toBeNull()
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
  ])('gives %i projects %i places', (projects, places) => {
    expect(Tally.placesFor(projects)).toBe(places)
  })

  // counting.md, "A small crowd"
  it('leaves a suspicion a suspicion, from the third project on', () => {
    const crowds = Array.from({ length: 11_000 }, (_, index) => index + 3)

    const worst = Math.max(
      ...crowds.map((projects) => {
        const places = Tally.placesFor(projects)
        return suspicion(0.1, inUse(projects, places) / places)
      }),
    )

    expect(worst).toBeLessThan(0.28)
  })
})
