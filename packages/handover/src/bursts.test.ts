import type { ProblemInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Bursts } from './bursts.ts'
import { Chart } from './chart.ts'
import { clock, hoursOf, now, problem, rateOf, repairedIn } from './night.ts'
import { Thing } from './thing.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

/** Eleven errors within an hour, and six more 14 hours later. */
const inBursts = {
  place: 'server',
  first: now - 21 * HOUR,
  errors: 17,
  pause: 14 * HOUR,
  rate: { ...rateOf(17, 21 * HOUR), pause: 14 * HOUR },
  hours: hoursOf({ 3: 11, 18: 6 }, { 22: 1, 23: 1 }),
} as const satisfies Partial<ProblemInNews>

const version = (name: string, hours: number, errors: number) => ({
  version: { name, cameOut: now - hours * HOUR },
  errors,
  runs: 100,
})

const repaired = (ago: number, more: Partial<ProblemInNews> = {}) =>
  problem(51, {
    ...inBursts,
    task: repairedIn('1.0.5'),
    first: now - (21 + ago) * HOUR,
    standing: { state: 'proven', expected: 9 },
    versions: [version('1.0.4', 40, 17), version('1.0.5', ago, 0)],
    ...more,
  })

const standsOf = (one: ProblemInNews) =>
  Wording.text(Thing.whole({ project: 'tram', problem: one }, clock).stands ?? [])

// docs/specs/004-interface-design/parts.md, "The dots"
describe('errors that come many at a time', () => {
  it('are told from those that come evenly by the longest that none came', () => {
    expect(Bursts.are(problem(51, inBursts))).toBe(true)
    expect(Bursts.are(problem(51, { ...inBursts, rate: rateOf(17, 21 * HOUR) }))).toBe(false)
  })

  it('stay so however long none came after a repair', () => {
    expect([2, 15, 400].map((ago) => Bursts.are(repaired(ago)))).toEqual([true, true, true])
    expect(Bursts.are(repaired(2, { pause: 3 * HOUR }))).toBe(false)
  })

  it('are told by all that was counted, while the version with the repair told nothing', () => {
    expect(Bursts.are(repaired(2, { versions: [version('1.0.4', 40, 17)] }))).toBe(true)
  })

  it('leave nothing to be expected, neither before now nor after it', () => {
    for (const one of [problem(51, inBursts), repaired(2)]) {
      const chart = Chart.of(one, clock)

      expect(chart?.missed.every((count) => count === 0)).toBe(true)
      expect(chart?.ahead.every((count) => count === 0)).toBe(true)
      expect(Wording.text(chart?.says ?? [])).toBe('In the last 24 hours 17 errors came.')
    }
  })

  it('are said to stay away for longer than ever, and else how many were expected', () => {
    expect(standsOf(repaired(15))).toBe(
      'None came for 15 hours after 1.0.5, longer than they ever stayed away before.',
    )
    expect(standsOf(repaired(13))).toBe('9 errors were expected after 1.0.5, and none came.')
    expect(standsOf(repaired(15, { pause: 0 }))).toContain('9 errors were expected')
    const unknown = { versions: [version('1.0.4', 40, 17)] }
    expect(standsOf(repaired(15, unknown))).toContain('9 errors were expected')
  })
})
