import type { ProblemInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Go } from './go.ts'
import { now, problem, rateOf } from './night.ts'

const HOUR = 3_600_000

const bringsOf = (about: Partial<ProblemInNews>) => Go.brings(problem(51, about), now)

// docs/specs/004-interface-design/parts.md, "A choice"
describe('what comes of a go', () => {
  it('is a repair, and how long it takes to prove that', () => {
    expect(bringsOf({ first: now - 10 * HOUR, errors: 11 })).toBe(
      'The next agent that is free repairs it, or asks you. It is proven after about 3½ hours in use without an error.',
    )
  })

  it.each([
    [
      'came only once',
      { errors: 1 },
      'It came only once, so no count can prove it: if it comes back, it asks again.',
    ],
    [
      'came two or three times',
      { errors: 3 },
      'It came too seldom to say how long its proof takes.',
    ],
    [
      'stopped already',
      { rate: rateOf(40, 10 * HOUR, 5 * HOUR) },
      'It stopped already, so no count can prove that repair.',
    ],
    [
      'is measured',
      { measured: { over: [], isOpen: true, furthest: null } },
      'Enough rounds within the budget prove it.',
    ],
  ])('says what proves it where it %s', (_, about, proof) => {
    expect(bringsOf(about)).toContain(`or asks you. ${proof}`)
  })
})
