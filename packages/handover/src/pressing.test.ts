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

  // docs/specs/007-problems/problems.md, "What hits very few"
  it('is nothing that hits very few, unless its makers say what somebody could not do', () => {
    const seldom = problem(1, {
      rate: rateOf(6, 6 * HOUR),
      versions: [{ version: { name: '1.0.4', cameOut: 0 }, errors: 6, runs: 36_000 }],
    })
    const asking = inHand({ words: 'Which one?', choices: ['This', 'That'], pick: 0 })

    expect(seldom.rate.goesOn).toBe(true)
    expect(Pressing.problem(seldom)).toBe(false)
    expect(Pressing.problem({ ...seldom, harm: 'could not open a room' })).toBe(true)
    expect(Pressing.problem({ ...seldom, task: asking })).toBe(true)
  })

  it('is nothing that hits very few when it came back either', () => {
    const versions = [{ version: { name: '1.0.4', cameOut: 0 }, errors: 6, runs: 36_000 }]
    const rate = { ...rateOf(6, 7 * HOUR, HOUR), pause: 4.5 * HOUR }
    const back = problem(1, { rate, versions })

    expect(Pressing.problem(back)).toBe(false)
    // Its makers say that it comes in no run, so nobody knows how few they are.
    expect(Pressing.problem({ ...back, isOutsideRuns: true })).toBe(true)
  })

  it('has an agent that stands still until somebody answers', () => {
    const asking = inHand({ words: 'Which one?', choices: ['This', 'That'], pick: 0 })
    expect(Pressing.problem({ ...over, task: inHand() })).toBe(false)
    expect(Pressing.problem({ ...over, task: asking })).toBe(true)
  })
})
