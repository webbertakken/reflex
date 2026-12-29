import { describe, expect, it } from 'vitest'
import { InRuns } from './in-runs.ts'

const version = (errors: number, runs: number) => ({
  version: { name: '1.0.4', cameOut: 0 },
  errors,
  runs,
})

// docs/specs/004-interface-design/parts.md, "Whether it grows"
describe('in how many runs an error comes', () => {
  it.each([
    [128, 7680, 'About 1 in 60 runs'],
    [2, 3, 'About 1 in 2 runs'],
    [3, 4, 'In about every run'],
    [7, 5, 'In about every run'],
    [2, 9310, 'About 1 in 4,700 runs'],
    [1, 730, '1 in 730 runs'],
    [1, 1, 'In its only run'],
  ])('is worked out for %i errors in %i runs', (errors, runs, says) => {
    expect(InRuns.of([version(errors, runs)])?.says).toBe(says)
  })

  it('counts the versions that have it alone', () => {
    expect(InRuns.of([version(1, 10), version(0, 9000), version(4, 40)])).toEqual({
      says: 'About 1 in 10 runs',
      how: 'of the versions that have it',
    })
  })

  it('is not told of a server with more errors than runs, for those came in no run', () => {
    const told = { from: 0, to: 9 }

    expect(InRuns.of([{ ...version(481, 21), told }])).toBeNull()
    expect(InRuns.of([{ ...version(21, 21), told }])?.says).toBe('In about every run')
  })

  it('is not known where no run was counted', () => {
    expect(InRuns.of([version(3, 0)])).toBeNull()
    expect(InRuns.of([])).toBeNull()
  })
})
