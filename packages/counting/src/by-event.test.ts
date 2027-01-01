import { describe, expect, it } from 'vitest'
import { ByEvent } from './by-event.ts'
import type { EventList, ProjectEvent } from './project-event.ts'

const day: ProjectEvent = ['ticket', 'buy', 'day']
const month: ProjectEvent = ['ticket', 'buy', 'month']
const buy: ProjectEvent = ['ticket', 'buy']
const back: ProjectEvent = ['ticket', 'give back']

const throughTheList = (): never => {
  throw new Error('it went through the list')
}

// docs/specs/006-counting/names.md, "A name"
describe('what stands by its events', () => {
  const these = ByEvent.of([day, back, month, buy], (one) => [one])

  it('is found by an event itself, and by none beside it', () => {
    expect(these.at(month)).toEqual([month])
    expect(these.at(buy)).toEqual([buy])
    expect(these.at(['ticket', 'buy', 'year'])).toEqual([])
    expect(these.at(['ticket', 'lose'])).toEqual([])
    expect(these.at(['train', 'buy'])).toEqual([])
  })

  it('is found by the action of an event with all of its types, in the order that they had', () => {
    expect(these.within(buy)).toEqual([day, month, buy])
    expect(these.within(month)).toEqual([month])
    expect(these.within(['ticket', 'lose'])).toEqual([])
  })

  it('is found by each event that it has', () => {
    const names = ByEvent.of([{ name: 'Tickets', events: [day, back] }], ({ events }) => events)

    expect(names.at(day)).toEqual(names.at(back))
    expect(names.at(day)).toMatchObject([{ name: 'Tickets' }])
  })

  it('is found by no word that every object knows', () => {
    expect(these.at(['constructor', 'name'])).toEqual([])
    expect(these.within(['constructor', 'name'])).toEqual([])
  })
})

describe('the events of a list', () => {
  const list: EventList = {
    ticket: { buy: ['day', 'month', ''], 'give back': [] },
    train: { buy: ['day'] },
  }

  it('are found by one of them, or by an action with all of its types', () => {
    const these = ByEvent.in(list)

    expect(these.at(month)).toEqual([month])
    expect(these.within(month)).toEqual([month])
    expect(these.at(buy)).toEqual([buy])
    expect(these.within(buy)).toEqual([day, month, buy])
    expect(these.within(back)).toEqual([back])
    expect(these.within(['train', 'buy'])).toEqual([['train', 'buy', 'day']])
  })

  it('are found by no word that is not on it, nor by one that every object knows', () => {
    const these = ByEvent.in(list)

    expect(these.within(['ticket', 'buy', 'year'])).toEqual([])
    expect(these.within(['ticket', 'lose'])).toEqual([])
    expect(these.within(['tram', 'buy'])).toEqual([])
    expect(these.within(['constructor', 'name'])).toEqual([])
    expect(these.within(['ticket', 'constructor'])).toEqual([])
  })

  it('stay the same things, so that each can be the key of a map', () => {
    const these = ByEvent.in(list)

    expect(these.within(buy)[0]).toBe(these.at(day)[0])
  })

  // architecture.md, "While nobody asks"
  it('are looked up where they stand, for there may be twenty thousand others', () => {
    const these = ByEvent.in(
      new Proxy(
        { ...list, ticket: new Proxy(list['ticket'] ?? {}, { ownKeys: throughTheList }) },
        {
          ownKeys: throughTheList,
        },
      ),
    )

    expect(these.within(buy)).toEqual([day, month, buy])
  })
})
