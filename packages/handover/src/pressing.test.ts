import { describe, expect, it } from 'vitest'
import { inHand, problem, rateOf } from './night.ts'
import { Pressing } from './pressing.ts'

const HOUR = 3_600_000
const over = problem(1, { rate: rateOf(20, 6 * HOUR, 90 * HOUR) })

// docs/specs/004-interface-design/parts.md, "A thing to decide"
describe('what needs a person now', () => {
  it('goes on', () => {
    expect(Pressing.problem(problem(1, { rate: rateOf(20, 6 * HOUR) }))).toBe(true)
    expect(Pressing.problem(over)).toBe(false)
  })

  it('has an agent that stands still until somebody answers', () => {
    const asking = inHand({ words: 'Which one?', choices: ['This', 'That'], pick: 0 })
    expect(Pressing.problem({ ...over, task: inHand() })).toBe(false)
    expect(Pressing.problem({ ...over, task: asking })).toBe(true)
  })
})
