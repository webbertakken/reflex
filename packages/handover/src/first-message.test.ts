import { describe, expect, it } from 'vitest'
import { FirstMessage } from './first-message.ts'
import { clock, now } from './night.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

// docs/specs/014-accounts/accounts.md, "The first minute"
describe('the first message of a project', () => {
  it('is waited for until one came, and never again', () => {
    expect(FirstMessage.isAwaited({ lastMessage: null, measured: null })).toBe(true)
    expect(FirstMessage.isAwaited({ lastMessage: now - 9000 * HOUR, measured: null })).toBe(false)
  })

  it('is not waited for where rounds alone come in', () => {
    const measured = {
      all: 38,
      budgets: 38,
      over: 0,
      worse: 0,
      isWorseWithin: true,
      came: 38,
      asking: { all: 0, first: [] },
    }

    expect(FirstMessage.isAwaited({ lastMessage: null, measured })).toBe(false)
  })

  it('is waited for since the project was set up', () => {
    expect(Wording.text(FirstMessage.since(now - HOUR, clock))).toBe(
      'It has waited for its first message since 07:40.',
    )
  })
})
