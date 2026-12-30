import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { clock, hoursOf, now, problem } from './night.ts'
import { Trend } from './trend.ts'

const HOUR = 3_600_000

/** So many errors in the last six hours, of which the running one is two thirds over, and in the six before. */
const trendOf = (lately: number, before: number, at = clock) =>
  Trend.of(problem(51, { hours: hoursOf({ 18: lately, 12: before }) }), at)

// docs/specs/004-interface-design/parts.md, "Whether it grows"
describe('whether a problem grows', () => {
  it.each([
    ['worse', 'Getting worse', 36, 22],
    ['worse', 'Getting worse', 5, 0],
    ['same', 'It goes on', 30, 25],
    ['same', 'It goes on', 25, 30],
    ['better', 'Getting better', 18, 36],
    ['stopped', 'It stopped', 0, 5],
    ['few', 'Now and then', 0, 4],
    ['few', 'Now and then', 3, 1],
    ['quiet', 'None lately', 0, 0],
  ])('is told by its last twelve hours: %s', (goes, says, lately, before) => {
    expect(trendOf(lately, before)).toMatchObject({ goes, says })
  })

  it('has the counts that it is made of', () => {
    expect(trendOf(1200, 22).how).toBe('1,200 since 03:00, 22 in the 6 hours before')
    expect(trendOf(0, 7).how).toBe('none since 03:00, 7 in the 6 hours before')
    expect(trendOf(8, 0).how).toBe('8 since 03:00, none in the 6 hours before')
  })

  it('has stopped once chance hardly explains the silence, also within the last six hours', () => {
    const silent = (errors: number, silentFor: number) =>
      Trend.of(
        problem(51, {
          hours: hoursOf({ 19: errors }),
          rate: { errors: errors - 1, during: 6 * HOUR, silentFor },
        }),
        clock,
      )

    expect(silent(11, 3 * HOUR)).toMatchObject({
      says: 'It stopped',
      how: '11 since 03:00, none since 05:40',
    })
    expect(silent(11, 3 * HOUR + 40).how).toBe('11 since 03:00, none since 05:40')
    expect(silent(11, HOUR).says).toBe('Getting worse')
    expect(silent(4, 5 * HOUR)).toMatchObject({
      says: 'Now and then',
      how: '4 in 12 hours, the last one 5 hours ago',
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
    const rate = { errors: 0, during: 9 * HOUR, silentFor: 9 * HOUR }

    expect(trendOf(0, 0).how).toBe('the last one within the last hour')
    expect(Trend.of(problem(51, { errors: 1, rate }), clock)).toEqual({
      goes: 'once',
      says: 'Once so far',
      how: 'it came 9 hours ago',
    })
  })

  it('has stopped once its repair is proven, however few came before', () => {
    const standing = { state: 'proven', expected: 6 } as const

    expect(Trend.of(problem(51, { standing }), clock)).toMatchObject({
      goes: 'stopped',
      how: 'none since yesterday, 21:00',
    })
    expect(Trend.of(problem(51, { standing, hours: hoursOf({ 20: 1 }) }), clock).goes).toBe('few')
  })
})
