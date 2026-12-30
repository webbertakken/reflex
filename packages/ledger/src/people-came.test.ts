import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)

const PAGES = { visit: { page: ['/'] } }

const open = (events: object = PAGES, users = 'visits') => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify({ users, events }), at('2025-01-01T00:00'))
  const come = (moment: string, times = 1, version = '1.0.0', by = 'person', place = 'browser') => {
    for (let nth = 0; nth < times; nth++) {
      const told = JSON.stringify({ place, version, by, runs: 1 })
      expect(ledger.kept()?.take(told, at(moment))).toMatchObject({ counted: true })
    }
  }
  /** A visit that tells what is new to it, as each first one of a day does. */
  const tells = (moment: string, ...visitor: readonly string[]) => {
    const told = JSON.stringify({
      place: 'browser',
      version: '1.0.0',
      by: 'person',
      runs: 1,
      visitor: { day: moment.slice(0, 10), tells: visitor },
    })
    expect(ledger.kept()?.take(told, at(moment))).toMatchObject({ counted: true })
  }
  const people = (moment: string, year?: 'by the week') =>
    ledger.kept()?.happenedThere(at(moment), year).people
  return {
    ledger,
    come,
    tells,
    people,
    visits: (...asked: Parameters<typeof people>) => people(...asked)?.course,
  }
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

  it('is counted in an hour in which another version brought nobody but a robot', () => {
    const { come, visits } = open()
    come('2026-12-29T09:10', 1, '1.1.0')
    come('2026-12-29T10:05', 1, '1.0.0', 'test')
    come('2026-12-29T10:10', 2, '1.1.0')

    expect(visits('2026-12-29T10:30')?.hours.slice(-2)).toEqual([1, 2])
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
    expect(open({}).people('2026-12-29T10:30')).toBeNull()
    expect(open().visits('2026-12-29T10:30')?.year).toEqual([0])
  })

  it('is told as different people where its makers tell those apart, each of them once a day', () => {
    const { come, tells, people } = open(PAGES, 'visitors')
    tells('2026-11-02T10:00', 'Day.New')
    tells('2026-12-28T09:10', 'Day.New', 'Week.New')
    tells('2026-12-28T13:10', 'Day.Returning')
    come('2026-12-28T13:20', 2)
    tells('2026-12-29T09:10', 'Day.Regained')
    come('2026-12-29T10:05', 2)
    const its = people('2026-12-29T10:30')

    expect(its?.counts).toBe('visitors')
    expect(its?.course.days.slice(-3)).toEqual([0, 2, 1])
    expect(its?.course.year).toEqual([4])
    // Of a day with two visitors in four visits, an hour with three visits had one and a half.
    expect(its?.course.hours.slice(-22, -20)).toEqual([1.5, 0])
    expect(its?.course.hours.at(-26)).toBe(0.5)
    expect(its?.course.hours.slice(-2).map((many) => many.toFixed(2))).toEqual(['0.33', '0.67'])
    expect(its?.course.untilHour[1]).toBe(0.5)
    expect(people('2026-12-29T10:30', 'by the week')?.course.year.slice(-2)).toEqual([0, 3])
  })
})

// docs/specs/006-counting/pulse.md, "The vital"
describe('the one number of a project', () => {
  const NAMED = {
    names: [
      { events: [['visit', 'page']], name: 'Pages opened', means: 'Somebody opened a page.' },
    ],
    groups: [
      { name: 'On the way', means: 'Do they arrive?', holds: ['Pages opened'], inOrder: true },
      { name: 'Reading', means: 'What do they read?', holds: ['Pages opened'] },
    ],
  }
  const countsOf = (users: string, groups: readonly object[] = NAMED.groups) => {
    const { ledger } = open(PAGES, users)
    expect(ledger.kept()?.takeNames(JSON.stringify({ ...NAMED, groups }))).toHaveProperty('events')
    return ledger.kept()?.happenedThere(at('2026-12-29T10:30')).counts
  }

  it('is who came, or a group of its makers that is no steps', () => {
    expect(countsOf('visitors')).toBe('visitors')
    expect(countsOf('repositories')).toBe('repositories')
    expect(countsOf('visits', NAMED.groups.slice(0, 1))).toBe('visits')
    expect(countsOf('visits')).toEqual({ group: 'Reading', called: null })
  })
})
