import type { ProblemInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Harm } from './harm.ts'
import { hoursOf, now, problem, rateOf, repairedIn } from './night.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** A problem that had so many errors in so many requests, all of which came today. */
const met = (errors: number, runs: number, during: number, silentFor = 0, isToday = true) =>
  problem(51, {
    place: 'server',
    sentence: null,
    errors,
    versions: [{ version: { name: '1.0.4', cameOut: now - DAY }, errors, runs }],
    hours: hoursOf(isToday ? { 3: errors } : {}),
    rate: rateOf(errors - 1, during, silentFor),
  })

const harm = 'could not open a room'
const task = { ...repairedIn('1.0.5'), noticed: 'saw an empty room' }

const feltOf = (one: ProblemInNews) => {
  const felt = Harm.felt(one)
  return felt && Wording.text(felt)
}

// docs/specs/004-interface-design/parts.md, "The harm"
describe('what somebody could not do', () => {
  it('is said by the makers of a step, with how often that was counted', () => {
    expect(feltOf({ ...met(15, 1086, DAY), harm })).toBe(
      'Somebody could not open a room. It happened in about 1 in 72 requests.',
    )
    expect(feltOf({ ...met(15, 0, DAY), harm })).toBe(
      'Somebody could not open a room. It happened 15 times.',
    )
    expect(feltOf({ ...met(1, 730, DAY), harm })).toBe(
      'Somebody could not open a room. It happened once in 730 requests.',
    )
    expect(feltOf(met(15, 1086, DAY))).toBeNull()
  })

  it('is not said by the makers of an error whose words say more', () => {
    const known = { words: 'the visitor left', owner: 'project' } as const

    expect(feltOf({ ...met(15, 1086, DAY), harm, sentence: known })).toBeNull()
    expect(feltOf({ ...met(15, 1086, DAY), harm, sentence: known, task })).toContain('saw an empty')
  })

  it('is said by whoever repaired it, for that is the more exact one', () => {
    const says = 'Somebody saw an empty room, says mender-1. It happened in about 1 in 72 requests.'

    expect(feltOf({ ...met(15, 1086, DAY), harm, task })).toBe(says)
    expect(feltOf({ ...met(15, 1086, DAY), harm: null, task })).toBe(says)
    expect(feltOf({ ...met(15, 1086, DAY), harm, task: repairedIn('1.0.5') })).toContain(
      'could not open',
    )
  })
})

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
    [
      'goes on',
      '18 errors in 24 hours. It was quiet for 14 hours before, and came back.',
      { ...met(18, 0, DAY), rate: { ...rateOf(17, DAY, 2 * HOUR), pause: 14 * HOUR } },
    ],
    ['once', 'It came once in 730 requests, 5 hours ago.', met(1, 730, 5 * HOUR, 5 * HOUR)],
    ['once', 'It came once, within the last hour.', met(1, 0, HOUR)],
    ['once', 'It came once, within the last hour.', met(1, 1, HOUR)],
    [
      'goes on',
      'Somebody could not open a room. 15 errors in 24 hours, about 1 in 72 requests, and more come.',
      { ...met(15, 1086, DAY), harm },
    ],
    [
      'goes on',
      'Somebody could not open a room. 9 errors in 24 hours, and more come.',
      { ...met(9, 0, HOUR), harm },
    ],
    [
      'stopped',
      'Somebody saw an empty room, says mender-1. 15 errors in 24 hours, about 1 in 72 requests. The last one came 5 hours ago.',
      { ...met(15, 1086, DAY, 5 * HOUR), harm, task },
    ],
    [
      'goes on',
      'Somebody saw an empty room, says mender-1. 9 errors in 24 hours, and more come.',
      { ...met(9, 0, HOUR), task },
    ],
    [
      'once',
      'Somebody could not open a room. It came once in 730 requests, 5 hours ago.',
      { ...met(1, 730, 5 * HOUR, 5 * HOUR), harm },
    ],
  ])('%s: %s', (is, says, one) => {
    const told = Harm.of(one)

    expect(told.is).toBe(is)
    expect(Wording.text(told.says)).toBe(says)
  })
})
