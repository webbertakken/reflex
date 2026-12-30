import { describe, expect, it } from 'vitest'
import { Harm } from './harm.ts'
import { hoursOf, now, problem, rateOf } from './night.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** A problem that had so many errors in so many requests, all of which came today. */
const met = (errors: number, runs: number, during: number, silentFor = 0, isToday = true) =>
  problem(51, {
    place: 'server',
    errors,
    versions: [{ version: { name: '1.0.4', cameOut: now - DAY }, errors, runs }],
    hours: hoursOf(isToday ? { 3: errors } : {}),
    rate: rateOf(errors - 1, during, silentFor),
  })

// docs/specs/004-interface-design/parts.md, "The harm"
describe('the harm of a problem', () => {
  it.each([
    [
      'goes on',
      '15 errors in 24 hours, about 1 in 72 requests, and more come.',
      met(15, 1086, DAY),
    ],
    ['goes on', '9 errors in 24 hours, and more come.', met(9, 0, HOUR)],
    [
      'stopped',
      '15 errors in 24 hours, about 1 in 72 requests. The last one came 5 hours ago.',
      met(15, 1086, DAY, 5 * HOUR),
    ],
    [
      'now and then',
      '2 errors in 24 hours, about 1 in 50 requests. The last one came within the last hour.',
      met(2, 100, DAY),
    ],
    [
      'stopped',
      '40 errors, nearly every request. The last one came 3 days ago.',
      met(40, 41, 30 * DAY, 3 * DAY, false),
    ],
    ['once', 'It came once in 730 requests, 5 hours ago.', met(1, 730, 5 * HOUR, 5 * HOUR)],
    ['once', 'It came once, within the last hour.', met(1, 0, HOUR)],
    ['once', 'It came once, within the last hour.', met(1, 1, HOUR)],
  ])('%s: %s', (is, says, one) => {
    const harm = Harm.of(one)

    expect(harm.is).toBe(is)
    expect(Wording.text(harm.says)).toBe(says)
  })
})
