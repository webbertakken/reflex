import { describe, expect, it } from 'vitest'
import * as ferry from './ferry.ts'
import { LastHours } from './last-hours.ts'

const inHours = Array.from({ length: 24 }, (_, nth) => (nth === 23 ? 5 : 1))

const since = (began: number | null, hoursKeptSince: number | null) =>
  LastHours.in({ daily: [], began, hoursKeptSince }, ferry.clock).knownFrom

// docs/specs/006-counting/counting.md, "By the hour"
describe('the last 24 hours of each event', () => {
  it('are of all who did it together, with the running hour as the last', () => {
    const daily = [ferry.event(['crane', 'stuck'], ferry.hourly(9, ...inHours), ferry.hourly(2))]
    const { from, events } = LastHours.in(ferry.thereWith({ daily }), ferry.clock)

    expect(new Date(from).toISOString()).toBe('2026-11-25T15:00:00.000Z')
    expect(events).toEqual([
      {
        event: ['crane', 'stuck'],
        hours: [...inHours.slice(0, -1), 7],
        byPeople: inHours,
        // The hour right before them is the last of the day before.
        before: Array.from({ length: 24 }, (_, nth) => (nth === 23 ? 9 : 0)),
      },
    ])
  })

  it('know at which hour everything came since the first event, or since hours are kept', () => {
    expect([since(5, null), since(5, 9), since(9, 5)]).toEqual([5, 9, 9])
    expect(since(null, null)).toBe(ferry.now)
  })

  it('have nothing of what came before its hours were kept', () => {
    const daily = [ferry.event(['crane', 'stuck'], { ...ferry.course(9), hours: [] })]
    const nobody = { ...ferry.course(0), hours: [] }
    const [its] = daily.map((one) => ({
      ...one,
      by: { ...one.by, pipeline: nobody, agent: nobody },
    }))

    expect(LastHours.in(ferry.thereWith({ daily: its ? [its] : [] }), ferry.clock).events).toEqual(
      [],
    )
  })
})
