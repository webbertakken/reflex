import type { ProblemInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FirstPage, type Answer } from './first-page.ts'
import { answer, clock, inHand, now, problem, rateOf } from './night.ts'
import { measuring, nights } from './rounds-story.ts'

const HOUR = 3_600_000

const thingsOf = (one: ReturnType<typeof answer>) =>
  FirstPage.of([one], now - HOUR, clock).parts.flatMap(({ things }) => things)

/** Its best choice and why, as in `repair, for it goes on`. */
const bestOf = (one: ReturnType<typeof answer>) =>
  thingsOf(one).flatMap(({ choices = [] }) =>
    choices.flatMap(({ name, because }) =>
      because === undefined ? [] : [`${name}, for ${because}`],
    ),
  )

const having = (about: Partial<ProblemInNews>) => answer('tram', { new: [problem(1, about)] })

const roundsOf = (values: readonly number[]) => {
  const { problems } = measuring([{ values }]).news(now - HOUR, now, 4)
  return answer('tram', { new: problems.new.first })
}

const measured = { over: [], isOpen: true, furthest: null }

// docs/specs/004-interface-design/parts.md, "A choice"
describe('the best choice', () => {
  it.each([
    ['repair, for it goes on', having({ rate: rateOf(30, 6 * HOUR) })],
    ['close, for it stopped', having({ errors: 30, rate: rateOf(30, 20 * HOUR, 19 * HOUR) })],
    ['repair, for it came more than once', having({ errors: 2, rate: rateOf(1, 9 * HOUR, HOUR) })],
    ['close, for it came once', having({ errors: 1, rate: rateOf(0, HOUR, HOUR) })],
    [
      'repair, for it is over in most of its rounds',
      roundsOf([...nights(9, 20), ...nights(12, 90)]),
    ],
    [
      'later, for it is within its budget in most of its rounds',
      roundsOf([...nights(20, 20), ...nights(2, 90), ...nights(3, 20)]),
    ],
    [
      'later, for its last rounds were within its budget',
      roundsOf([...nights(9, 20), ...nights(5, 90), ...nights(2, 20)]),
    ],
  ])('is %s', (best, one) => {
    expect(bestOf(one)).toEqual([best])
  })

  it('is not told of a budget of which no rounds are there, nor how bad that is', () => {
    const [thing] = thingsOf(having({ measured }))

    expect(bestOf(having({ measured }))).toEqual([])
    expect(thing?.harm).toBeUndefined()
  })

  it.each<[string, Answer]>([
    [
      'It stays broken, and about 5 more errors come an hour. It stands here until you choose.',
      having({ rate: rateOf(30, 6 * HOUR) }),
    ],
    [
      'It stays open, though it came only once. It moves up by itself once it goes on.',
      having({ errors: 1, rate: rateOf(0, HOUR, HOUR) }),
    ],
    [
      'The agent stands still. It goes on once you answer.',
      answer('tram', {
        asking: [
          problem(1, { task: inHand({ words: 'Which?', choices: ['This', 'That'], pick: 0 }) }),
        ],
      }),
    ],
    ['The next one waits for you.', answer('tram', {}, { trusts: [{ kind: 'x', held: 5 }] })],
  ])('says beside Later until when: %s', (brings, one) => {
    const [thing] = thingsOf(one)

    expect(thing?.choices?.find(({ name }) => name === 'later')?.brings).toBe(brings)
  })
})
