import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)
const DAY = 86_400_000
const now = at('2026-12-26T10:20')

type Types = Readonly<Record<string, readonly string[]>>

/** A project that is there for its tickets, whatever it tells of them. */
const counter = () => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false })
  const names = [
    { name: 'Tickets', means: 'Somebody bought a ticket.', events: [['ticket', 'buy']] },
  ]
  const groups = [
    { name: 'Sales', means: 'What people buy.', holds: ['Tickets'], total: ['Tickets'] },
  ]
  return {
    publish: (moment: string, ticket: Types) => {
      ledger.publish(JSON.stringify({ users: 'visits', events: { ticket } }), at(moment))
      if (Object.hasOwn(ticket, 'buy')) {
        expect(ledger.kept()?.takeNames(JSON.stringify({ names, groups }))).not.toHaveProperty(
          'refused',
        )
      }
    },
    sells: (moment: string, times: number, ...event: readonly string[]) => {
      const events = [{ event: ['ticket', ...event], times }]
      const message = { place: 'server', version: '1.0.0', by: 'person', events }
      return ledger.kept()?.take(JSON.stringify(message), at(moment))
    },
    daily: () =>
      (ledger.kept()?.happenedThere(now).daily ?? []).map(({ event, knownSince }) => [
        event.join(' '),
        knownSince && new Date(knownSince).toISOString().slice(0, 16),
      ]),
    vital: () => ledger.kept()?.news(now - DAY, now, 4).pulse.vital,
    forget: () => sql.run(`DELETE FROM known_events`),
    sweep: (moment: string) => ledger.kept()?.sweep(at(moment)),
  }
}

// docs/specs/006-counting/changes.md, "What is compared"
describe('since when an event can be told', () => {
  it('is kept from the first vocabulary that has it', () => {
    const { publish, sells, daily } = counter()
    publish('2026-12-01T00:00', { buy: ['day'] })
    publish('2026-12-20T09:00', { buy: ['day', 'month'] })
    sells('2026-12-26T09:00', 1, 'buy', 'day')
    sells('2026-12-26T09:00', 1, 'buy', 'month')

    expect(daily()).toEqual([
      ['ticket buy day', '2026-12-01T00:00'],
      ['ticket buy month', '2026-12-20T09:00'],
    ])
  })

  it('stays when it leaves and comes back, and begins again once it was forgotten', () => {
    const { publish, sells, daily, sweep } = counter()
    publish('2026-10-01T00:00', { buy: ['day'] })
    publish('2026-10-02T00:00', {})
    publish('2026-10-03T00:00', { buy: ['day'] })
    sells('2026-10-03T09:00', 1, 'buy', 'day')
    expect(daily()).toEqual([['ticket buy day', '2026-10-01T00:00']])

    publish('2026-10-04T00:00', {})
    sweep('2026-11-20T00:00')
    publish('2026-11-20T00:00', {})
    publish('2026-11-21T00:00', { buy: ['day'] })
    expect(daily()).toEqual([['ticket buy day', '2026-11-21T00:00']])
  })

  it('is not known of what an older Reflex kept, until the next vocabulary', () => {
    const { publish, sells, daily, forget } = counter()
    publish('2026-12-01T00:00', { buy: ['day'] })
    sells('2026-12-02T09:00', 1, 'buy', 'day')
    forget()
    expect(daily()).toEqual([['ticket buy day', null]])

    publish('2026-12-05T00:00', { buy: ['day'] })
    expect(daily()).toEqual([['ticket buy day', '2026-12-05T00:00']])
  })

  it('goes on for what was told without a type before it had any, and the other way round', () => {
    const { publish, sells, daily } = counter()
    publish('2026-12-01T00:00', { buy: [], lose: ['bag'] })
    publish('2026-12-25T18:00', { buy: ['day'], lose: [] })

    for (const event of [['buy'], ['buy', 'day'], ['lose'], ['lose', 'bag']])
      expect(sells('2026-12-26T09:00', 1, ...event)).toMatchObject({ counted: true })
    expect(daily()).toEqual([
      ['ticket buy day', '2026-12-25T18:00'],
      ['ticket buy', '2026-12-01T00:00'],
      ['ticket lose', '2026-12-25T18:00'],
      ['ticket lose bag', '2026-12-01T00:00'],
    ])
  })
})

/** Of one kind so many a day since long ago, and of another so many since last night. */
const vitalWith = (late: number) => {
  const { publish, sells, vital } = counter()
  publish('2026-12-01T00:00', { buy: ['day'] })
  publish('2026-12-25T20:00', { buy: ['day', 'month'] })
  for (const day of ['24', '25', '26']) sells(`2026-12-${day}T09:00`, 90, 'buy', 'day')
  sells('2026-12-26T09:10', late, 'buy', 'month')
  return vital()
}

// docs/specs/006-counting/pulse.md, "The vital"
describe('the number of a project beside the day before', () => {
  it('stands there where nine in ten of it could be told then', () => {
    expect(vitalWith(10)?.lately).toMatchObject({ now: 100, before: 90 })
    expect(vitalWith(10)?.each.slice(-3)).toEqual([90, 90, 100])
  })

  it('stands beside nothing where more of it is new', () => {
    expect(vitalWith(11)).toMatchObject({ each: [101], lately: { now: 101, before: null } })
  })

  it.each([[[]], [['a card']]])(
    'stands there where it is told by other kinds since: %j',
    (former) => {
      const { publish, sells, vital } = counter()
      publish('2026-12-01T00:00', { buy: former })
      sells('2026-12-24T12:00', 40, 'buy', ...former)
      sells('2026-12-25T12:00', 50, 'buy', ...former)
      publish('2026-12-25T20:00', { buy: ['day', 'month'] })
      sells('2026-12-26T09:00', 60, 'buy', 'day')

      expect(vital()?.lately).toMatchObject({ now: 110, before: 40 })
    },
  )
})
