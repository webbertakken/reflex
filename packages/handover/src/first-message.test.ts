import type { News } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FirstMessage } from './first-message.ts'
import { clock, now, quiet } from './night.ts'
import { measuring, nights } from './rounds-story.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

const newsWith = (its: Partial<News>): News => ({ ...quiet, ...its })

// docs/specs/014-accounts/accounts.md, "The first minute"
describe('the first message of a project', () => {
  it('is waited for until one came, and never again', () => {
    expect(FirstMessage.isAwaited(newsWith({ lastMessage: null }))).toBe(true)
    expect(FirstMessage.isAwaited(newsWith({ lastMessage: now - 9000 * HOUR }))).toBe(false)
  })

  it('is not waited for where rounds alone come in', () => {
    const { measured } = measuring([{ values: nights(9, 40) }]).news(now - HOUR, now, 4)

    expect(FirstMessage.isAwaited(newsWith({ lastMessage: null, measured }))).toBe(false)
  })

  it('is waited for since the project was set up', () => {
    expect(Wording.text(FirstMessage.since({ since: now - HOUR }, clock))).toBe(
      'It has waited for its first message since 07:40.',
    )
  })

  it('is still waited for after a test, of which it says when that was', () => {
    const onlyChecked = now - 48 * HOUR
    const says = 'Only a check came yet, on 24 December. '

    expect(Wording.text(FirstMessage.checked({ onlyChecked }, clock))).toBe(
      `${says}It waits for its first message.`,
    )
    expect(Wording.text(FirstMessage.since({ since: now - HOUR, onlyChecked }, clock))).toBe(
      `${says}It has waited for its first message since 07:40.`,
    )
    const { below } = FirstMessage.noDoings('quay', { lastMessage: null, onlyChecked }, clock)
    expect(Wording.text(below)).toBe(
      `${says}What people do in it stands here by the day, from then on.`,
    )
  })
})
