import { describe, expect, it } from 'vitest'
import { EventNames } from './event-names.ts'

const list = { ticket: { buy: ['day', 'month'], 'give back': [] }, page: { open: [] } }

const sold = {
  events: [['ticket', 'buy']],
  name: 'Tickets sold',
  means: 'Somebody bought a ticket.',
  more: 'good',
}
const each = {
  events: [['ticket', 'buy']],
  name: 'Tickets for a [type]',
  means: 'Somebody bought a ticket for a [type].',
}
const back = {
  events: [['ticket', 'give back']],
  name: 'Tickets given back',
  means: 'Somebody gave a ticket back.',
  more: 'bad',
}
const tickets = {
  name: 'Tickets',
  means: 'What people buy.',
  holds: ['Tickets sold', 'Tickets given back'],
  total: ['Tickets sold'],
}

const read = (names: unknown, groups?: unknown) =>
  EventNames.read(JSON.stringify({ names, groups }), list)

// docs/specs/006-counting/names.md
describe('what the makers call the events of a project', () => {
  it('is read with its groups, or without any', () => {
    expect(read([sold, each, back], [tickets])).toEqual({
      read: { names: [sold, each, back], groups: [tickets] },
    })
    expect(read([sold])).toEqual({ read: { names: [sold], groups: [] } })
  })

  it.each([
    [[{ ...sold, events: [] }], 'names.0.events has to hold something'],
    [[{ ...sold, events: [['ticket']] }], 'names.0.events.0 has to be two or three words'],
    [[{ ...sold, events: ['ticket'] }], 'names.0.events.0 has to be two or three words'],
    [[{ ...sold, events: [['ticket', '']] }], 'names.0.events.0 has to be two or three words'],
    [[{ ...sold, events: [['ticket', 7]] }], 'names.0.events.0 has to be two or three words'],
    [
      [{ ...sold, events: [['ticket', 'x'.repeat(201)]] }],
      'names.0.events.0 has to be two or three words',
    ],
    [[{ ...sold, more: 'fine' }], 'names.0.more has to be good or bad'],
    [[{ ...sold, means: 'x'.repeat(401) }], 'names.0.means has to be 1 to 400 characters'],
    [[{ ...sold, colour: 'red' }], 'names.0 has an unknown field: colour'],
  ])('is refused where it is not what it has to be', (names, why) => {
    expect(read(names)).toEqual({ refused: why })
  })

  it.each([
    [['ticket', 'sell'], 'ticket, sell'],
    [['tickets', 'buy'], 'tickets, buy'],
    [['ticket', 'buy', 'year'], 'ticket, buy, year'],
    [['page', 'open', 'home'], 'page, open, home'],
  ])('is refused for an event that the project does not have: %j', (event, words) => {
    expect(read([sold, { ...back, events: [['page', 'open'], event] }])).toEqual({
      refused: `names.1: ${words} is no event of the vocabulary`,
    })
  })

  it('is refused with a blank that nothing fills', () => {
    expect(read([{ ...each, events: [['page', 'open']] }])).toEqual({
      refused: 'names.0: page, open has no type for [type]',
    })
    expect(read([{ ...sold, means: each.means }])).toEqual({
      refused: 'names.0: its name has no [type], as means has',
    })
  })

  it('is refused where two are called the same', () => {
    expect(read([sold, { ...back, name: 'Tickets sold' }])).toEqual({
      refused: 'two are called Tickets sold',
    })
    expect(read([sold, back], [tickets, tickets])).toEqual({ refused: 'two are called Tickets' })
  })

  it('is refused with a group of names that are not there', () => {
    expect(read([sold], [tickets])).toEqual({
      refused: 'groups.0: there is no name Tickets given back',
    })
    expect(read([sold, back], [{ ...tickets, holds: ['Tickets given back'] }])).toEqual({
      refused: 'groups.0: its total has Tickets sold, which it does not hold',
    })
    expect(read([sold, back], [{ ...tickets, total: undefined }])).toHaveProperty('read')
  })
})

const without = (...names: readonly unknown[]) => {
  const reading = read(names)
  return 'read' in reading ? EventNames.without(reading.read, list) : reading
}

describe('the events without a name', () => {
  it('are those for which none stands, alone or with others', () => {
    expect(without(sold, back)).toEqual([['page', 'open']])
    expect(without({ ...sold, events: [['ticket', 'buy', 'day']] })).toEqual([
      ['ticket', 'buy', 'month'],
      ['ticket', 'give back'],
      ['page', 'open'],
    ])
  })
})
