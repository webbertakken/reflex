import { describe, expect, it } from 'vitest'
import { InRuns } from './in-runs.ts'

const of = (...versions: Parameters<typeof InRuns.of>[0]['versions']) =>
  InRuns.of({ versions, place: 'machine' })

const version = (errors: number, runs: number) => ({
  version: { name: '1.0.4', cameOut: 0 },
  errors,
  runs,
})

// docs/specs/004-interface-design/parts.md, "How many meet it"
describe('how many meet an error', () => {
  it.each([
    [128, 7680, 'About 1 in 60 runs'],
    [2, 3, 'About 1 in 2 runs'],
    [3, 4, 'Nearly every run'],
    [7, 5, 'Nearly every run'],
    [2, 9310, 'About 1 in 4,700 runs'],
    [1, 730, '1 in 730 runs'],
    [1, 1, 'The only run so far'],
  ])('is worked out for %i errors in %i runs', (errors, runs, says) => {
    expect(of(version(errors, runs))?.says).toBe(says)
  })

  it('counts what a server did as requests', () => {
    expect([InRuns.many(651, 'server'), InRuns.many(1, 'browser')]).toEqual([
      '651 requests',
      '1 visit',
    ])
  })

  it('counts the versions that have it alone', () => {
    expect(of(version(1, 10), version(0, 9000), version(4, 40))).toEqual({
      says: 'About 1 in 10 runs',
      how: '5 of 50, in versions with this error',
      within: 'about 1 in 10 runs',
      among: '10 runs',
      each: 10,
    })
  })

  it('counts all that ran since for a single error, which says nothing of its own version', () => {
    expect(of(version(0, 8), version(1, 20), version(0, 1690), version(0, 17))).toEqual({
      says: '1 in 1,700 runs',
      how: '1 of 1,727, since the version that had it',
      within: '1 in 1,700 runs',
      among: '1,700 runs',
      each: 1700,
    })
  })

  it('is not told of what comes in no run, which has hours in the place of runs', () => {
    const outside = { place: 'server', isOutsideRuns: true } as const

    expect(InRuns.of({ versions: [version(5, 90)], ...outside })).toBeNull()
    expect(InRuns.amid(90, 9 * 3_600_000, outside)).toBe('9 hours')
    expect(InRuns.amid(90, 9 * 3_600_000, { place: 'server' })).toBe('90 requests')
  })

  it.each([
    ['browser', '1 in 16 visits'],
    ['server', '1 in 16 requests'],
  ] as const)('calls a run what it is to whoever uses it: %s', (place, says) => {
    expect(InRuns.of({ versions: [version(1, 16)], place })?.says).toBe(says)
  })

  it('is not told of a server with more errors than runs, for those came in no run', () => {
    const told = { from: 0, to: 9 }

    expect(of({ ...version(481, 21), told })).toBeNull()
    expect(of({ ...version(21, 21), told })?.says).toBe('Nearly every run')
  })

  it('is not known where no run was counted', () => {
    expect(of(version(3, 0))).toBeNull()
    expect(of()).toBeNull()
  })
})
