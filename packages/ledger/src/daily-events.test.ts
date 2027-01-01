import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Column, onlyRow } from './sql.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)

const vocabulary = JSON.stringify({
  users: 'visits',
  events: { ticket: { buy: ['day', 'month'], 'give back': [] } },
})

const day = ['ticket', 'buy', 'day']
const back = ['ticket', 'give back']

/** A project that began long ago, and what it was told at each of these moments. */
const told = (moments: Readonly<Record<string, readonly unknown[]>>, whose?: string) => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false })
  ledger.publish(vocabulary, at('2026-01-01T00:00'))
  const tell = (moment: string, events: readonly unknown[], by = 'person') => {
    const message = { place: 'server', version: '1.0.0', by, events }
    expect(ledger.kept()?.take(JSON.stringify(message), at(moment))).toMatchObject({
      counted: true,
    })
  }
  for (const [moment, events] of Object.entries(moments)) tell(moment, events, whose)
  return {
    tell,
    sql,
    keptSince: (moment = '2026-12-29T10:00') =>
      ledger.kept()?.happenedThere(at(moment)).hoursKeptSince,
    began: () => ledger.kept()?.happenedThere(at('2026-12-29T10:00')).began,
    daily: (moment: string) => ledger.kept()?.happenedThere(at(moment)).daily ?? [],
    byWeek: (moment: string) => ledger.kept()?.happenedThere(at(moment), 'by the week').daily ?? [],
    earlier: () => Column.number(onlyRow(sql.run('SELECT count(*) AS rows FROM earlier')), 'rows'),
  }
}

/** The 60 days until today, of which these are the last. */
const until = (...last: readonly number[]) => [
  ...Array.from({ length: 60 - last.length }, () => 0),
  ...last,
]

/** What was done yesterday alone, how much of that until this hour, and so many hours after it began at 11:00 two days ago. */
const yesterday = (untilHour: number, whole: number, each: Readonly<Record<number, number>>) => ({
  days: until(whole, 0),
  untilHour: { 0: 0, 1: untilHour, 7: 0, 30: 0 },
  hours: Array.from({ length: 49 }, (_, nth) => each[nth] ?? 0),
  year: [whole],
})

const none = (many: number) => Array.from({ length: many }, () => 0)

const some = (hours: readonly number[] = []) =>
  hours.flatMap((count, nth) => (count > 0 ? [[nth, count]] : []))

// docs/specs/003-system-architecture/architecture.md, "What is kept"
describe('what each day brought', () => {
  it('is told of each event, on each of the last 60 days and in the order of the vocabulary', () => {
    const { daily } = told({
      '2026-10-30T12:00': [back],
      '2026-12-26T12:00': [back],
      '2026-12-27T12:00': [day, { event: day, times: 40 }],
      '2026-12-28T12:00': [day],
    })

    expect(daily('2026-12-29T10:00')).toMatchObject([
      { event: day, by: { person: { days: until(41, 1, 0) } } },
      { event: back, by: { person: { days: until(1, 0, 0, 0) } } },
    ])
    expect(daily('2026-12-28T23:59')[1]).toMatchObject({
      by: { person: { days: [1, ...until(1, 0, 0).slice(1)] } },
    })
    expect(daily('2027-12-29T10:00')).toEqual([])
  })

  it('is told of a year of 52 weeks as well, by the week for whoever asks', () => {
    const { daily, byWeek } = told({
      '2025-12-30T12:00': [back],
      '2025-12-31T12:00': [back, back],
      '2026-01-06T12:00': [back],
      '2026-12-22T12:00': [day],
      '2026-12-23T12:00': [day],
      '2026-12-29T08:00': [day],
    })
    const year = (events: ReturnType<typeof daily>) => events.map(({ by }) => by.person.year)
    expect(year(daily('2026-12-29T10:00'))).toEqual([[3], [3]])
    expect(year(byWeek('2026-12-29T10:00'))).toEqual([
      [...none(50), 1, 2],
      [3, ...none(51)],
    ])
    expect(daily('2026-12-29T10:00')[1]?.by.person.days).toEqual(until())
  })

  it('says how much of that came until this hour, on each day that today is held against', () => {
    const [morning, noon, evening] = [[day, day], [day], [day, day, day]]
    const { daily } = told(
      Object.fromEntries(
        ['2026-11-29', '2026-12-22', '2026-12-28', '2026-12-29'].flatMap((date) => [
          [`${date}T08:10`, morning],
          [`${date}T12:00`, noon],
          [`${date}T12:40`, noon],
          [`${date}T20:59`, evening],
        ]),
      ),
    )
    const untilHour = (moment: string) => daily(moment)[0]?.by.person.untilHour

    expect(untilHour('2026-12-29T08:59')).toEqual({ 0: 0, 1: 0, 7: 0, 30: 0 })
    expect(untilHour('2026-12-29T12:59')).toEqual({ 0: 2, 1: 2, 7: 2, 30: 2 })
    expect(untilHour('2026-12-29T13:00')).toEqual({ 0: 4, 1: 4, 7: 4, 30: 4 })
    expect(untilHour('2026-12-29T21:00')).toEqual({ 0: 7, 1: 7, 7: 7, 30: 7 })
    expect(untilHour('2026-12-30T13:00')).toEqual({ 0: 0, 1: 4, 7: 0, 30: 0 })
  })

  it('says what each hour brought, two days back and as far as the running one', () => {
    const { tell, daily } = told({
      '2026-12-27T12:59': [day],
      '2026-12-27T13:10': [{ event: day, times: 3 }, back],
      '2026-12-28T13:10': [{ event: day, times: 40 }],
      '2026-12-29T00:20': [day],
      '2026-12-29T12:05': [{ event: day, times: 7 }],
    })
    tell('2026-12-29T12:50', [day], 'agent')
    tell('2026-12-29T13:30', [{ event: day, times: 9 }])
    const [bought, given] = daily('2026-12-29T13:40')
    expect(bought?.by.person.hours).toHaveLength(49)
    expect(some(bought?.by.person.hours)).toEqual([
      [0, 3],
      [24, 40],
      [35, 1],
      [47, 7],
      [48, 9],
    ])
    expect(some(bought?.by.agent.hours)).toEqual([[47, 1]])
    expect(bought?.by.pipeline.hours).toEqual([])
    expect(some(given?.by.person.hours)).toEqual([[0, 1]])
    expect(daily('2026-12-29T14:00')[1]?.by.person.hours).toEqual([])
  })

  it('knows from when on hours were kept, where a day was counted before that', () => {
    const { tell, sql, keptSince } = told({
      '2026-12-27T09:10': [day],
      '2026-12-28T09:10': [day, back],
    })
    expect(keptSince()).toBeNull()

    // A day of which only the end was kept by the hour, and one of which nothing was.
    sql.run(
      `UPDATE earlier SET person = 5 WHERE category = 'ticket' AND action = 'buy' AND day = ?`,
      at('2026-12-28T00:00') / 86_400_000,
    )
    expect(keptSince()).toBe(at('2026-12-28T09:00'))
    sql.run('DELETE FROM earlier')
    expect(keptSince()).toBe(at('2026-12-29T00:00'))

    tell('2026-12-29T08:10', [day])
    expect(keptSince()).toBe(at('2026-12-29T00:00'))
    expect(keptSince('2027-01-01T10:00')).toBeNull()
  })

  it('knows the hours since the first that was kept, whatever came only before it', () => {
    const { tell, sql, keptSince } = told({
      '2026-12-28T06:10': [day, back],
    })
    sql.run('DELETE FROM earlier')
    tell('2026-12-28T09:10', [['ticket', 'buy', 'month']])
    tell('2026-12-28T15:10', [day])

    expect(keptSince()).toBe(at('2026-12-28T09:00'))
  })

  it('knows in which hour the first event came', () => {
    const { tell, began } = told({}, 'person')
    expect(began()).toBeNull()

    tell('2026-12-27T12:40', [day], 'test')
    expect(began()).toBeNull()

    tell('2026-12-28T12:40', [day])
    tell('2026-12-28T14:10', [back])
    expect(began()).toBe(at('2026-12-28T12:00'))

    tell('2027-02-28T12:40', [day])
    expect(began()).toBe(at('2026-12-28T00:00'))
  })

  it('tells persons, pipelines and agents apart', () => {
    const { tell, daily } = told({ '2026-12-28T08:10': [day] })
    tell('2026-12-28T09:10', [{ event: day, times: 20 }], 'pipeline')
    tell('2026-12-28T10:10', [{ event: day, times: 300 }], 'agent')
    tell('2026-12-28T11:10', [day])

    expect(daily('2026-12-29T11:59')).toEqual([
      {
        event: day,
        by: {
          person: yesterday(1, 2, { 21: 1, 24: 1 }),
          pipeline: yesterday(20, 20, { 22: 20 }),
          agent: yesterday(300, 300, { 23: 300 }),
        },
        knownSince: at('2026-01-01T00:00'),
        leftAt: null,
      },
    ])
  })

  it('has nothing that a test did', () => {
    const { daily, earlier } = told({ '2026-12-29T08:10': [day] }, 'test')

    expect(daily('2026-12-29T10:00')).toEqual([])
    expect(earlier()).toBe(0)
  })

  it('has no hours of a day on which only tests did it, where an older Reflex kept one', () => {
    const { tell, sql, daily } = told({ '2026-12-28T08:10': [day] })
    tell('2026-12-29T08:10', [day], 'test')
    sql.run(
      `INSERT INTO earlier (day, category, action, type, hour, person, pipeline, agent)
      VALUES (?, 'ticket', 'buy', 'day', 8, 0, 0, 0)`,
      at('2026-12-29T00:00') / 86_400_000,
    )

    const [bought] = daily('2026-12-29T10:00')
    expect(bought?.by.person.days).toEqual(until(1, 0))
    expect(some(bought?.by.person.hours)).toEqual([[22, 1]])
  })

  it('keeps one row an hour of an event for as long as it is held against, and no longer', () => {
    const { tell, earlier } = told({
      '2026-11-29T08:10': [day, day, back],
      '2026-11-29T08:50': [day],
      '2026-11-29T09:00': [day],
    })
    expect(earlier()).toBe(3)

    tell('2026-12-29T10:00', [])
    tell('2026-12-29T10:00', [day])
    expect(earlier()).toBe(4)

    tell('2026-12-30T10:00', [day])
    expect(earlier()).toBe(2)
  })
})
