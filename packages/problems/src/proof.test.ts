import { describe, expect, it } from 'vitest'
import { Proof } from './proof.ts'

describe('Proof.expected', () => {
  it('is the errors in each run before, times the runs since; the first one starts the clock', () => {
    expect(Proof.expected({ errors: 101, runs: 5000 }, { runs: 1000 })).toBeCloseTo(20)
  })

  // problems.md, "On a server the hours count as well"
  it('is what the hours say, when they say less than the runs', () => {
    const before = { errors: 101, runs: 5000, during: 50 }

    expect(Proof.expected(before, { runs: 1000, during: 5 })).toBeCloseTo(10)
    expect(Proof.expected(before, { runs: 1000, during: 40 })).toBeCloseTo(20)
  })

  it('takes longer than any pause from which they came back', () => {
    const before = { errors: 101, runs: 5000, during: 50, pause: 20 }
    const shareOf = (during: number) => Proof.share(before, { runs: 9000, during })

    expect(Proof.lastsNeeded(before)).toBe(20)
    expect([shareOf(10), shareOf(20)]).toEqual([0.5, 1])
    expect(Proof.lastsNeeded({ ...before, pause: 1 })).toBeCloseTo(1.52, 2)
    expect(Proof.lastsNeeded({ errors: 101, runs: 5000, pause: 20 })).toBe(0)
    expect(Proof.expected(before, { runs: 1000 })).toBeCloseTo(20)
  })

  it('is nothing before the first run', () => {
    expect(Proof.expected({ errors: 101, runs: 5000 }, { runs: 0 })).toBe(0)
  })

  it('is nothing after an error that came once, for it tells nothing of how often', () => {
    expect(Proof.expected({ errors: 1, runs: 5000 }, { runs: 1_000_000 })).toBe(0)
  })

  it('takes every error for a run, also when the runs were not told', () => {
    expect(Proof.expected({ errors: 101, runs: 0 }, { runs: 101 })).toBeCloseTo(100)
  })
})

/** Repairs that do nothing: the error comes as often as before. How many of them are proven? */
const provenByChance = (errors: number, rounds = 20_000) => {
  let seed = 20_261_226
  const runsUntilTheNext = () => {
    seed = (seed * 48_271) % 2_147_483_647
    return -Math.log(seed / 2_147_483_647) * 200
  }
  let proven = 0

  for (let round = 0; round < rounds; round++) {
    let runs = 0
    for (let error = 1; error < errors; error++) runs += runsUntilTheNext()
    if (runsUntilTheNext() >= Proof.runsNeeded({ errors, runs })) proven++
  }

  return proven / rounds
}

describe('Proof.runsNeeded', () => {
  // research/proof.md
  it.each([2, 3, 5, 30])('is wrong once in twenty times after %i errors', (errors) => {
    expect(provenByChance(errors)).toBeCloseTo(1 / 20, 2)
  })

  it('is when three more were to be expected, after many errors', () => {
    const before = { errors: 1001, runs: 50_000 }

    expect(Proof.expected(before, { runs: Proof.runsNeeded(before) })).toBeCloseTo(3, 1)
  })

  it('is out of reach after an error that came once', () => {
    expect(Proof.runsNeeded({ errors: 1, runs: 5000 })).toBe(Infinity)
  })
})

describe('Proof.provenAt', () => {
  it('is when enough runs are there, if they come as they did since the version came out', () => {
    expect(Proof.provenAt({ runs: 50, needed: 200, since: 1000 }, 1500)).toBe(3000)
  })

  it('is not before it ran for as long as that takes', () => {
    const enoughRuns = { runs: 50, needed: 5, since: 1000 }

    expect(Proof.provenAt({ ...enoughRuns, lasts: 900 }, 1500)).toBe(1900)
    expect(Proof.provenAt({ ...enoughRuns, lasts: 20 }, 1500)).toBe(1050)
  })

  it('is not foreseen after two or three errors, for the next hour moves it by days', () => {
    const said = [1, 2, 3, 4].map((errors) => Proof.isUnforeseen({ errors }))

    expect(said).toEqual([false, true, true, false])
    expect(
      Proof.provenAt({ runs: 50, needed: 200, since: 1000, isUnforeseen: true }, 1500),
    ).toBeNull()
  })

  it('is never, when no number of runs is enough', () => {
    expect(Proof.provenAt({ runs: 50, needed: Infinity, since: 1000 }, 1500)).toBeNull()
  })
})
