import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { Harm } from './harm.ts'
import { clock, hoursOf, now, problem, rateOf } from './night.ts'
import { Trend } from './trend.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

const DAY = 24 * HOUR

/** A problem that is older than the hours that are compared. */
const old = (about: Parameters<typeof problem>[1] = {}) =>
  problem(51, { first: now - 3 * DAY, ...about })

/** So many errors in the last six hours, of which the running one is two thirds over, and in the six before. */
const trendOf = (lately: number, before: number, at = clock, goesOn = true) => {
  const hours = hoursOf({ 18: lately, 12: before })
  return Trend.of(old({ hours, rate: { ...rateOf(187, 20 * HOUR), goesOn } }), at)
}

/** One whose first error came so many hours ago. */
const began = (hoursAgo: number, came: Record<number, number>) =>
  Trend.of(problem(51, { first: now - hoursAgo * HOUR, hours: hoursOf(came) }), clock)

// docs/specs/004-interface-design/parts.md, "Whether it grows"
describe('whether a problem grows', () => {
  it.each([
    ['worse', 'Getting worse', 36, 22],
    ['worse', 'Getting worse', 5, 0],
    ['same', 'It goes on', 30, 25],
    ['same', 'It goes on', 25, 30],
    ['better', 'Getting better', 18, 36],
    ['same', 'It goes on', 0, 2],
    ['same', 'It goes on', 3, 1],
    ['quiet', 'None lately', 0, 0],
  ])('is told by its last twelve hours: %s', (goes, says, lately, before) => {
    expect(trendOf(lately, before)).toMatchObject({ goes, says })
  })

  it.each([
    ['worse', 'Getting worse', 36, 22],
    ['few', 'Now and then', 30, 25],
    ['stopped', 'It stopped', 0, 5],
    ['few', 'Now and then', 0, 4],
    ['few', 'Now and then', 3, 1],
  ])('is told so of what does not go on: %s', (goes, says, lately, before) => {
    expect(trendOf(lately, before, clock, false)).toMatchObject({ goes, says })
  })

  it('never says otherwise than its harm, for both stand on the same pages', () => {
    const words = {
      'goes on': [] as string[],
      'comes and goes': [] as string[],
      stopped: [] as string[],
    }
    for (const errors of [2, 3, 5, 9, 40]) {
      for (const during of [2, 8, 20, 700]) {
        for (const silentFor of [0, 1, 3, 7, 13]) {
          for (const pause of [0, 2, 9]) {
            const rate = {
              ...rateOf(errors - 1, during * HOUR, silentFor * HOUR),
              pause: pause * HOUR,
            }
            const hours = hoursOf({ [23 - silentFor]: errors })
            const one = old({ errors, rate, hours, versions: [] })
            const { is } = Harm.of(one)
            if (is !== 'once' && is !== 'now and then') words[is].push(Trend.of(one, clock).goes)
          }
        }
      }
    }

    expect(new Set(words['goes on'])).toEqual(new Set(['same', 'worse', 'better']))
    expect(new Set(words['comes and goes'])).toEqual(new Set(['returns']))
    expect(new Set(words.stopped)).toEqual(new Set(['stopped']))
  })

  it('has the counts that it is made of', () => {
    expect(trendOf(1200, 22).how).toBe('1,200 in the last 6 hours, 22 in the 6 before')
    expect(trendOf(8, 0).how).toBe('8 in the last 6 hours, none in the 6 before')
  })

  it('has stopped once chance hardly explains the silence, also within the last six hours', () => {
    const silent = (errors: number, silentFor: number) =>
      Trend.of(
        old({
          hours: hoursOf({ 19: errors }),
          rate: rateOf(errors - 1, 6 * HOUR, silentFor),
        }),
        clock,
      )

    expect(silent(11, 3 * HOUR)).toMatchObject({
      says: 'It stopped',
      how: 'none since 05:40',
    })
    expect(silent(11, 3 * HOUR + 40).how).toBe('none since 05:40')
    expect(silent(11, HOUR).says).toBe('Getting worse')
    expect(silent(4, 5 * HOUR)).toMatchObject({ says: 'It stopped', how: 'none since 03:40' })
    expect(silent(4, 2 * HOUR)).toMatchObject({
      says: 'It goes on',
      how: '4 in 12 hours, the last one 2 hours ago',
    })
  })

  it('counts the running hour for as much of it as is over', () => {
    const [begun, over] = [now - (now % HOUR), now - (now % HOUR) + HOUR - 1].map((at) =>
      Clock.at(at, 'UTC'),
    )

    // What five hours brought is more than what six did, though it is hardly a larger number.
    expect(trendOf(30, 20, begun).goes).toBe('worse')
    expect(trendOf(30, 20, over).goes).toBe('same')
  })

  it('says when the last one came where there are too few to compare', () => {
    const rate = rateOf(0, 9 * HOUR, 9 * HOUR)

    expect(trendOf(0, 0).how).toBe('the last one within the last hour')
    expect(Trend.of(problem(51, { errors: 1, rate }), clock)).toEqual({
      goes: 'once',
      says: 'Once so far',
      how: 'it came 9 hours ago',
    })
  })

  it('began where there are no hours before it to compare with', () => {
    const says = 'the last one within the last hour'

    expect(began(1, { 22: 14 })).toEqual({ goes: 'began', says: 'It began 1 hour ago', how: says })
    expect(began(5.5, { 18: 2 })).toMatchObject({ says: 'It began 5½ hours ago' })
    expect(began(6.5, { 18: 30, 17: 1 }).goes).toBe('began')
  })

  it('is compared with as many hours before as it is old', () => {
    // Three in the hour before are as many as twenty in six hours.
    expect(began(3 * 24, { 18: 20, 17: 3 }).goes).toBe('worse')
    expect(began(6.7, { 18: 20, 17: 3 }).goes).toBe('same')
  })

  it('comes and goes while it is quiet for no longer than it once was before', () => {
    const rate = { ...rateOf(17, 21 * HOUR, 2 * HOUR + 40 * MINUTE), pause: 14 * HOUR }
    const hours = hoursOf({ 8: 5, 20: 2 })

    expect(Trend.of(old({ rate, hours }), clock)).toEqual({
      goes: 'returns',
      says: 'It comes and goes',
      how: 'none since 06:00',
    })
  })

  it('has stopped once its repair is proven, however few came before', () => {
    const standing = { state: 'proven', expected: 6 } as const
    const rate = rateOf(3, 24 * HOUR, 11 * HOUR + 40 * 60_000)

    expect(Trend.of(problem(51, { standing, rate }), clock)).toMatchObject({
      goes: 'stopped',
      how: 'none since yesterday, 21:00',
    })
  })

  it('goes on in older versions alone, where newer ones run without it', () => {
    const hours = hoursOf({ 20: 40 })
    const older = { goes: 'older', says: 'Only in older versions', how: '40 in the last 6 hours' }
    const versions = [
      { version: { name: '1.0.4', cameOut: now - 9 }, errors: 188, runs: 900 },
      { version: { name: '1.0.5', cameOut: now - 8 }, errors: 0, runs: 400 },
    ]

    expect(Trend.of(problem(51, { hours, versions }), clock)).toEqual(older)
    const standing = { state: 'proven', expected: 6 } as const
    expect(Trend.of(problem(51, { hours, standing }), clock)).toEqual(older)
  })
})
