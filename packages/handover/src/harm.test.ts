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
      'In about 1 in 72 requests somebody could not open a room.',
    )
    expect(feltOf({ ...met(15, 0, DAY), harm })).toBe('15 times somebody could not open a room.')
    expect(feltOf({ ...met(1, 730, DAY), harm })).toBe(
      'Once in 730 requests somebody could not open a room.',
    )
    expect(feltOf(met(15, 1086, DAY))).toBeNull()
  })

  it('is not said by the makers of an error whose words say more', () => {
    const known = { words: 'the visitor left', owner: 'project' } as const

    expect(feltOf({ ...met(15, 1086, DAY), harm, sentence: known })).toBeNull()
    expect(feltOf({ ...met(15, 1086, DAY), harm, sentence: known, task })).toContain('saw an empty')
  })

  it('is said by whoever repaired it, for that is the more exact one', () => {
    const says = 'In about 1 in 72 requests somebody saw an empty room, says mender-1.'

    expect(feltOf({ ...met(15, 1086, DAY), harm, task })).toBe(says)
    expect(feltOf({ ...met(15, 1086, DAY), harm: null, task })).toBe(says)
    expect(feltOf({ ...met(15, 1086, DAY), harm, task: repairedIn('1.0.5') })).toContain(
      'could not open',
    )
  })
})

const briefOf = (one: ProblemInNews) => {
  const { brief } = Harm.of(one)
  return brief && Wording.text(brief)
}

describe('the harm in one line', () => {
  it('is how many meet it, for where only the name of a problem stands', () => {
    expect(briefOf({ ...met(15, 1086, DAY), harm })).toBe(
      'In about 1 in 72 requests somebody could not open a room. The last one came within the last hour.',
    )
    expect(briefOf(met(15, 1086, DAY, 5 * HOUR))).toBe(
      '15 errors, about 1 in 72 requests. The last one came 5 hours ago.',
    )
    expect(briefOf(met(15, 0, DAY))).toBe('15 errors. The last one came within the last hour.')
  })

  it('is when it came, of what came once', () => {
    expect(briefOf(met(1, 730, 5 * HOUR, 5 * HOUR))).toBe('5 hours ago.')
    expect(briefOf({ ...met(1, 730, HOUR), harm })).toBe(
      'Within the last hour somebody could not open a room.',
    )
  })
})

describe('which hurts most', () => {
  it('is what goes on, then what came more than once, then what most of them meet', () => {
    const [goesOn, often, seldom, once] = [
      met(9, 9000, HOUR),
      met(15, 1086, DAY, 5 * HOUR),
      met(15, 9000, DAY, 5 * HOUR),
      met(1, 20, HOUR, HOUR),
    ]

    expect([once, seldom, often, goesOn].toSorted(Harm.byWorst)).toEqual([
      goesOn,
      often,
      seldom,
      once,
    ])
  })
})

describe('the harm of a problem', () => {
  it('says in how many bursts it came, where nobody knows how many meet it', () => {
    const rate = { ...rateOf(6, 7 * HOUR, HOUR), pause: 4.5 * HOUR }
    const saysOf = (runs: number, more: Partial<ProblemInNews> = {}) =>
      Wording.text(
        Harm.of({ ...met(6, runs, DAY), hours: hoursOf({ 16: 1, 21: 5 }), rate, ...more }).says,
      )
    const back = 'The last one came 1 hour ago. It was quiet for 4½ hours before, and came back.'

    expect(saysOf(0)).toBe(`6 errors in 24 hours, in two bursts. ${back}`)
    expect(saysOf(0, { rate: { ...rate, silentFor: 0 } })).toBe(
      '6 errors in 24 hours, in two bursts. The last one came within the last hour, and more come.',
    )
    expect(saysOf(0, { hours: hoursOf({ 20: 1, 21: 5 }) })).toBe(`6 errors in 24 hours. ${back}`)
    // One by one is no burst, and nor is one that nobody knows to have paused.
    expect(saysOf(0, { hours: hoursOf({ 3: 1, 16: 1, 21: 1 }) })).toBe(
      `3 errors in 24 hours. ${back}`,
    )
    expect(saysOf(0, { rate: rateOf(6, 7 * HOUR) })).toBe(
      '6 errors in 24 hours. The last one came within the last hour, and more come.',
    )
    expect(saysOf(36_000)).toBe(`6 errors in 24 hours, about 1 in 6,000 requests. ${back}`)
  })

  it.each([
    [
      'goes on',
      '15 errors in 24 hours, about 1 in 72 requests. The last one came within the last hour, and more come.',
      met(15, 1086, DAY),
    ],
    [
      'goes on',
      '9 errors in 24 hours. The last one came within the last hour, and more come.',
      met(9, 0, HOUR),
    ],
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
      'comes and goes',
      '18 errors in 24 hours. The last one came 2 hours ago. It was quiet for 14 hours before, and came back.',
      { ...met(18, 0, DAY), rate: { ...rateOf(17, DAY, 2 * HOUR), pause: 14 * HOUR } },
    ],
    ['once', 'An error came once in 730 requests, 5 hours ago.', met(1, 730, 5 * HOUR, 5 * HOUR)],
    ['once', 'An error came once, within the last hour.', met(1, 0, HOUR)],
    ['once', 'An error came once, within the last hour.', met(1, 1, HOUR)],
    [
      'goes on',
      'In about 1 in 72 requests somebody could not open a room. 15 errors in 24 hours. The last one came within the last hour, and more come.',
      { ...met(15, 1086, DAY), harm },
    ],
    [
      'goes on',
      'Somebody could not open a room. 9 errors in 24 hours. The last one came within the last hour, and more come.',
      { ...met(9, 0, HOUR), harm },
    ],
    [
      'stopped',
      'In about 1 in 72 requests somebody saw an empty room, says mender-1. 15 errors in 24 hours. The last one came 5 hours ago.',
      { ...met(15, 1086, DAY, 5 * HOUR), harm, task },
    ],
    [
      'goes on',
      'Somebody saw an empty room, says mender-1. 9 errors in 24 hours. The last one came within the last hour, and more come.',
      { ...met(9, 0, HOUR), task },
    ],
    [
      'once',
      'Once in 730 requests, 5 hours ago, somebody could not open a room.',
      { ...met(1, 730, 5 * HOUR, 5 * HOUR), harm },
    ],
  ])('%s: %s', (is, says, one) => {
    const told = Harm.of(one)

    expect(told.is).toBe(is)
    expect(Wording.text(told.says)).toBe(says)
  })
})
