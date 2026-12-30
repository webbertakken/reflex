import type { ProblemInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { now, problem, rateOf, repairedIn } from './night.ts'
import { Quiet } from './quiet.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

/** A repair that came out 9 hours ago, of errors of which the last one came so long before that. */
const doubtOf = (before: number, about: Partial<ProblemInNews> = {}) => {
  const doubt = Quiet.doubt(
    problem(51, {
      errors: 16,
      rate: rateOf(16, 21 * HOUR, (9 + before) * HOUR),
      standing: { state: 'proven', expected: 7 },
      task: repairedIn('1.0.5'),
      versions: [
        { version: { name: '1.0.4', cameOut: now - 30 * HOUR }, errors: 16, runs: 90 },
        { version: { name: '1.0.5', cameOut: now - 9 * HOUR }, errors: 0, runs: 90 },
      ],
      ...about,
    }),
    now,
  )
  return doubt && Wording.text(doubt)
}

// docs/specs/004-interface-design/parts.md, "How it stopped"
describe('a repair of errors that stayed away already', () => {
  it('says so, for they may have stopped by themselves', () => {
    const says =
      'The last error came 2 hours before its repair was out, so it may have stopped by itself.'

    expect(doubtOf(2)).toBe(says)
    expect(doubtOf(2, { standing: { state: 'repaired' } })).toBeNull()
  })

  it.each([
    ['where the last one came within the hour before it', 0.9, {}],
    ['where they stayed away for as long before, and came back', 2, { pause: 2 * HOUR }],
    ['where an older version had one after it', -3, {}],
    ['of a single one, which nothing can prove', 2, { errors: 1 }],
    ['before anybody repaired it', 2, { task: null }],
    ['in a version that told nothing yet', 2, { versions: [] }],
  ])('does not %s', (_, before, about) => {
    expect(doubtOf(before, about)).toBeNull()
  })
})
