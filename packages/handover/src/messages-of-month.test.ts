import { describe, expect, it } from 'vitest'
import { MessagesOfMonth } from './messages-of-month.ts'
import { clock } from './night.ts'
import { Wording } from './wording.ts'

const month = 2026 * 12 + 11
const most = 1_000_000

// docs/specs/014-accounts/accounts.md, "What it may cost"
describe('the messages of a month', () => {
  it.each([
    [0, 0, '0 of 1,000,000 messages.'],
    [1, 0, '1 of 1,000,000 messages.'],
    [999, 1, '999 of 1,000,000 messages. 1 more was refused.'],
    [1000, 0, 'About 1,000 of 1,000,000 messages.'],
    [812_400, 0, 'About 812,000 of 1,000,000 messages.'],
    [1_000_000, 12_310, 'About 1,000,000 of 1,000,000 messages. About 12,300 more were refused.'],
  ])('are told as they are known: %i and %i', (came, refused, says) => {
    expect(
      Wording.text(MessagesOfMonth.says({ month, came, refused, nearest: came }, 1_000_000)),
    ).toBe(says)
  })

  it.each([
    [799_999, null],
    [
      800_000,
      'mona/harbour told about 800,000 of the 1,000,000 messages that it may in December. After those the rest is refused.',
    ],
    [
      1_000_000,
      'mona/harbour told all 1,000,000 messages that it may in December, so the rest is refused.',
    ],
  ])('are worth a word once there are %i', (came, says) => {
    const messages = { month, came: came + 200_000, refused: 0, nearest: came }
    const told = MessagesOfMonth.nearing('mona/harbour', messages, most, clock)

    expect(told && Wording.text(told)).toBe(says)
  })

  it.each([
    [799_999, null],
    [800_000, 'That is most of what it may tell. After that the rest is refused.'],
    [1_000_000, 'That is all that it may tell, so the rest is refused.'],
  ])('are followed by what comes of it: %i', (came, says) => {
    const follows = MessagesOfMonth.follows(
      { month, came: came + 200_000, refused: 0, nearest: came },
      most,
    )

    expect(follows && Wording.text(follows)).toBe(says)
  })
})
