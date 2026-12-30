import { describe, expect, it } from 'vitest'
import { Silence } from './silence.ts'

const HOUR = 3_600_000

// docs/specs/004-interface-design/parts.md, "A thing to decide"
describe('a silence', () => {
  it.each([
    ['of a tenth of the time after 29 errors', 29, 1, true],
    ['of a tenth of the time after 28 errors', 28, 1, false],
    ['of half of the time after five errors', 5, 5, true],
    ['of half of the time after four errors', 4, 5, false],
    ['of nearly all the time after one error', 1, 9.6, true],
    ['of most of the time after one error', 1, 9.4, false],
    ['of all the time', 1, 10, true],
    ['of more than the time that is counted', 3, 12, true],
    ['of less than an hour, however many came', 100_000, 0.99, false],
    ['without an error before it', 0, 10, false],
  ])('%s', (_, errors, silentFor, isBeyond) => {
    expect(Silence.isBeyondChance({ errors, during: 10 * HOUR, silentFor: silentFor * HOUR })).toBe(
      isBeyond,
    )
  })

  // Eleven errors within an hour, five of them 14 hours later, and two after those.
  const inBursts = { errors: 17, during: 21 * HOUR, pause: 14 * HOUR }

  it('says nothing while it is no longer than one from which they came back', () => {
    const said = [5, 14, 14.1].map((hours) =>
      Silence.isBeyondChance({ ...inBursts, silentFor: hours * HOUR }),
    )

    expect(said).toEqual([false, false, true])
  })

  it.each([
    ['that is no longer than one before it', inBursts, 3, true],
    ['of less than an hour', inBursts, 0.9, false],
    ['that is longer than each before it', inBursts, 15, false],
    ['after errors that chance spreads so', { ...inBursts, errors: 3 }, 3, false],
    ['after errors without a pause', { errors: 17, during: 21 * HOUR }, 3, false],
  ])('is one of errors that come and go: one %s', (_, came, silentFor, comesAndGoes) => {
    expect(Silence.isBetweenBursts({ ...came, silentFor: silentFor * HOUR })).toBe(comesAndGoes)
  })

  it('tells errors that come many at a time from those that chance spreads so', () => {
    expect(Silence.isInBursts(inBursts)).toBe(true)
    expect(Silence.isInBursts({ ...inBursts, errors: 3 })).toBe(false)
    expect(Silence.isInBursts({ ...inBursts, errors: 0 })).toBe(false)
    expect(Silence.isInBursts({ errors: 17, during: 21 * HOUR })).toBe(false)
  })
})
