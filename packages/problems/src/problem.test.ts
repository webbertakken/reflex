import { describe, expect, it } from 'vitest'
import { Problem, type InVersion } from './problem.ts'
import { Proof } from './proof.ts'

/** Versions 1.0.0, 1.0.1 and so on, a day after each other, with their errors and runs. */
const versions = (...counts: [errors: number, runs: number][]): InVersion[] =>
  counts.map(([errors, runs], day) => ({
    version: { name: `1.0.${day}`, cameOut: day },
    errors,
    runs,
  }))

const repairedIn = (day: number, foundProven: { expected: number } | null = null) => ({
  repairedIn: { name: `1.0.${day}`, cameOut: day },
  foundProven,
})

describe('Problem.isMadeBy', () => {
  // problems.md, "Whose an error is"
  it("takes the project's own errors and unknown ones, and not those of its user", () => {
    const words = "can't load [file]"

    expect(Problem.isMadeBy({ words, owner: 'project' })).toBe(true)
    expect(Problem.isMadeBy({ words, owner: 'user' })).toBe(false)
    expect(Problem.isMadeBy(null)).toBe(true)
  })
})

describe('Problem.standing', () => {
  it.each(['new', 'only counted', 'closed', 'waiting', 'in hand'] as const)(
    'is %s for as long as no repair is named, whatever is counted',
    (handling) => {
      expect(Problem.standing(handling, versions([5, 100], [0, 1_000_000]))).toEqual({
        state: handling,
      })
    },
  )

  it('is repaired when a version is named, until that version runs', () => {
    expect(Problem.standing(repairedIn(1), versions([5, 100]))).toEqual({ state: 'repaired' })
    expect(Problem.standing(repairedIn(1), versions([5, 100], [0, 0]))).toEqual({
      state: 'repaired',
    })
  })

  it('is being proven by thirds of the runs that it takes', () => {
    const thirds = [1, 37, 38, 75, 111].map((runs) =>
      Problem.standing(repairedIn(1), versions([5, 100], [0, runs])),
    )

    expect(thirds).toMatchObject([
      { state: 'being proven', expected: 0.04, thirds: 0 },
      { state: 'being proven', expected: 1.48, thirds: 0 },
      { state: 'being proven', expected: 1.52, thirds: 1 },
      { state: 'being proven', expected: 3, thirds: 2 },
      { state: 'being proven', expected: 4.44, thirds: 2 },
    ])
  })

  it('tells how many runs there were since when, and how many it takes', () => {
    const counts = versions([5, 100], [0, 0], [0, 30], [0, 7])

    expect(Problem.standing(repairedIn(1), counts)).toMatchObject({
      runs: 37,
      since: 2,
      needed: Proof.runsNeeded({ errors: 5, runs: 100 }),
    })
  })

  it('stays proven when older versions run on, but not when the error comes back', () => {
    const found = repairedIn(1, { expected: 4.5 })

    expect(Problem.standing(found, versions([5, 9000], [0, 112]))).toEqual({
      state: 'proven',
      expected: 4.5,
    })
    expect(Problem.standing(found, versions([5, 100], [0, 900]))).toMatchObject({ expected: 36 })
    expect(Problem.standing(found, versions([5, 9000], [1, 112]))).toMatchObject({ state: 'back' })
  })

  it('is proven once it ran long enough without the error', () => {
    expect(Problem.standing(repairedIn(1), versions([5, 100], [0, 112]))).toEqual({
      state: 'proven',
      expected: 4.48,
    })
  })

  it('adds up every version without the repair, and every one with it', () => {
    const counts = versions([2, 60], [3, 40], [0, 70], [0, 42])

    expect(Problem.standing(repairedIn(2), counts)).toEqual({ state: 'proven', expected: 4.48 })
  })

  it('is back with the first error from the version of the repair, or from a later one', () => {
    expect(Problem.standing(repairedIn(1), versions([5, 100], [1, 50]))).toEqual({
      state: 'back',
      came: 1,
      expected: 2,
    })
    expect(Problem.standing(repairedIn(1), versions([5, 100], [0, 1000], [2, 50]))).toEqual({
      state: 'back',
      came: 2,
      expected: 42,
    })
  })

  it('is back with an error from a run that was never told', () => {
    expect(Problem.standing(repairedIn(1), versions([5, 100], [1, 0])).state).toBe('back')
  })

  // problems.md, "Solved in a version"
  it('does not mind an error from an older version', () => {
    expect(Problem.standing(repairedIn(1), versions([500, 10_000], [0, 1000])).state).toBe('proven')
  })

  it('is back at once when the version that is named had the error all along', () => {
    expect(Problem.standing(repairedIn(0), versions([5, 100])).state).toBe('back')
  })
})

/** The same on a server, where each version told something from the one hour until the other. */
const onServer = (
  ...counts: [errors: number, runs: number, from: number, to: number][]
): InVersion[] =>
  counts.map(([errors, runs, from, to], day) => ({
    version: { name: `1.0.${day}`, cameOut: from },
    errors,
    runs,
    told: { from, to },
  }))

const repairedAt = (hour: number, nth = 1) => ({
  repairedIn: { name: `1.0.${nth}`, cameOut: hour },
  foundProven: null,
})

// problems.md, "On a server the hours count as well"
describe('Problem.standing on a server', () => {
  it('is not proven by a few runs at once, when the errors come by the clock', () => {
    const before = [16, 7, 0, 12] as const

    expect(
      Problem.standing(repairedAt(12), onServer([...before], [0, 100, 12, 12.1])),
    ).toMatchObject({ state: 'being proven', thirds: 0, runs: 100, since: 12 })
    expect(Problem.standing(repairedAt(12), onServer([...before], [0, 100, 12, 15]))).toMatchObject(
      { state: 'proven', expected: (15 * 3) / 12 },
    )
  })

  it('is not proven by the hours alone either', () => {
    expect(
      Problem.standing(repairedAt(12), onServer([5, 100, 0, 12], [0, 40, 12, 90])),
    ).toMatchObject({ state: 'being proven', thirds: 1, expected: 1.6 })
  })

  it('tells for how long it has to run', () => {
    const before = { errors: 5, runs: 100, during: 12 }

    expect(
      Problem.standing(repairedAt(12), onServer([5, 100, 0, 11], [0, 40, 12, 13])),
    ).toMatchObject({ lasts: Proof.lastsNeeded(before) })
    expect(Proof.lastsNeeded(before) / 12).toBeCloseTo(Proof.runsNeeded(before) / 100)
  })

  it('takes the versions without the repair for as long as any of them told something', () => {
    const counts = onServer([3, 50, 0, 5], [2, 50, 5, 20], [0, 500, 12, 13])

    expect(Problem.standing(repairedAt(12, 2), counts)).toMatchObject({ expected: 4 / 20 })
  })

  it('takes as long as they ever stayed away before they came back', () => {
    const counts = onServer([50, 100, 0, 12], [0, 900, 12, 17])
    const standing = (pause: number) => Problem.standing(repairedAt(12), counts, pause)

    expect(standing(4)).toMatchObject({ state: 'proven' })
    expect(standing(10)).toMatchObject({ state: 'being proven', thirds: 1, lasts: 10 })
  })

  it('goes by the runs alone when the repair was out before the first error', () => {
    const counts = onServer([5, 100, 12, 12], [0, 112, 12, 12])

    expect(Problem.standing(repairedAt(12), counts)).toMatchObject({ state: 'proven' })
  })
})

describe('Problem.known', () => {
  // problems.md, "From the first error to the proof"
  it('says of every state how it is known', () => {
    expect(Problem.known).toEqual({
      new: 'counted',
      'only counted': 'decided',
      closed: 'decided',
      waiting: 'decided',
      'in hand': 'said',
      repaired: 'said',
      'being proven': 'expected',
      proven: 'counted',
      back: 'counted',
    })
  })
})

describe('Problem.reactionTime', () => {
  it('runs from the first error until the version came out that was proven', () => {
    expect(Problem.reactionTime(1000, { name: '1.0.4', cameOut: 61_000 })).toBe(60_000)
  })
})
