import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)

const open = (events: object = { visit: { page: ['/'] } }) => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify({ users: 'visits', events }), at('2025-01-01T00:00'))
  const come = (moment: string, times = 1, version = '1.0.0', by = 'person', place = 'browser') => {
    for (let nth = 0; nth < times; nth++) {
      const told = JSON.stringify({ place, version, by, runs: 1 })
      expect(ledger.kept()?.take(told, at(moment))).toMatchObject({ counted: true })
    }
  }
  const visits = (moment: string, year?: 'by the week') =>
    ledger.kept()?.happenedThere(at(moment), year).visits
  return { come, visits }
}

// docs/specs/006-counting/pulse.md, "The vital"
describe('who came to a site', () => {
  it('is counted by the hour and by the day, all versions together and people alone', () => {
    const { come, visits } = open()
    come('2026-10-01T10:00', 4)
    come('2026-12-28T09:10', 2)
    come('2026-12-28T13:10', 3)
    come('2026-12-29T09:10', 1)
    come('2026-12-29T09:40', 2, '1.1.0')
    come('2026-12-29T10:05', 1, '1.1.0')
    come('2026-12-29T09:20', 9, '1.1.0', 'agent')
    come('2026-12-29T09:20', 9, '1.1.0', 'person', 'server')
    const its = visits('2026-12-29T10:30')

    expect(its?.days.slice(-2)).toEqual([5, 4])
    expect(its?.days.slice(0, -2).every((count) => count === 0)).toBe(true)
    expect(its?.untilHour).toMatchObject({ 0: 3, 1: 2 })
    expect(its?.hours.slice(-2)).toEqual([3, 1])
    expect(its?.year).toEqual([13])
  })

  it('goes by the week in a year, for whoever asks', () => {
    const { come, visits } = open()
    come('2025-11-01T10:00', 2)
    come('2026-12-20T10:00', 3)
    come('2026-12-29T09:10')

    expect(visits('2026-12-29T10:30', 'by the week')?.year.slice(-2)).toEqual([3, 1])
    expect(visits('2026-12-29T10:30', 'by the week')?.year).toHaveLength(52)
  })

  it('is told of no project without pages, and is nobody where nobody came', () => {
    expect(open({}).visits('2026-12-29T10:30')).toBeNull()
    expect(open().visits('2026-12-29T10:30')?.year).toEqual([0])
  })
})
