import { describe, expect, it } from 'vitest'
import { LinesTime } from './lines-asked.ts'

const now = Date.parse('2026-12-26T10:20:30Z')
const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000]
const nothing = { within: null, since: null, until: null }

describe('the time of a list', () => {
  it('is the last 24 hours, with the quarter that is running', () => {
    expect(LinesTime.of(nothing, now)).toEqual({
      within: '24h',
      since: Date.parse('2026-12-25T10:30:00Z'),
      stretch: 15 * MINUTE,
      many: 96,
    })
  })

  it('is as long as somebody asks, by whole hours once that is long', () => {
    expect(LinesTime.of({ ...nothing, within: '7d' }, now)).toEqual({
      within: '7d',
      since: Date.parse('2026-12-19T11:00:00Z'),
      stretch: 2 * HOUR,
      many: 84,
    })
  })

  it('goes from one moment to another', () => {
    const [since, until] = [now - 3 * HOUR, now - HOUR]

    expect(LinesTime.of({ ...nothing, since, until }, now)).toEqual({
      within: null,
      since: since - (since % MINUTE),
      stretch: 2 * MINUTE,
      many: 61,
    })
    expect(LinesTime.of({ ...nothing, since: now - 9 * DAY }, now)).toMatchObject({
      stretch: 3 * HOUR,
    })
  })

  it.each([
    [DAY, 15 * MINUTE, 96],
    [15 * HOUR, 10 * MINUTE, 90],
    [2 * DAY, 30 * MINUTE, 96],
    [3 * DAY, HOUR, 72],
    [90 * DAY, DAY, 90],
    [365 * DAY, 4 * DAY, 92],
  ])('has columns of a round length: %d', (long, stretch, many) => {
    const until = now - (now % DAY)

    expect(LinesTime.of({ ...nothing, since: until - long, until }, now)).toMatchObject({
      stretch,
      many,
    })
  })

  it('has a day or a minute at least where one end is missing or wrong', () => {
    expect(LinesTime.of({ ...nothing, until: now }, now).since).toBe(now - DAY - 30_000)
    expect(LinesTime.of({ ...nothing, since: now + DAY }, now)).toMatchObject({ many: 2 })
  })
})
