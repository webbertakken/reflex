import { describe, expect, it } from 'vitest'
import * as ferry from './ferry.ts'
import { LastHours } from './last-hours.ts'

const inHours = Array.from({ length: 24 }, (_, nth) => (nth === 23 ? 5 : 1))

// docs/specs/006-counting/counting.md, "By the hour"
describe('the last 24 hours of each event', () => {
  it('are of all who did it together, with the running hour as the last', () => {
    const daily = [ferry.event(['crane', 'stuck'], ferry.hourly(9, ...inHours), ferry.hourly(2))]
    const { from, events } = LastHours.in(daily, ferry.clock)

    expect(new Date(from).toISOString()).toBe('2026-11-25T15:00:00.000Z')
    expect(events).toEqual([
      { event: ['crane', 'stuck'], hours: [...inHours.slice(0, -1), 7], byPeople: inHours },
    ])
  })

  it('have nothing of what came before its hours were kept', () => {
    const daily = [ferry.event(['crane', 'stuck'], { ...ferry.course(9), hours: [] })]
    const nobody = { ...ferry.course(0), hours: [] }
    const [its] = daily.map((one) => ({
      ...one,
      by: { ...one.by, pipeline: nobody, agent: nobody },
    }))

    expect(LastHours.in(its ? [its] : [], ferry.clock).events).toEqual([])
  })
})
