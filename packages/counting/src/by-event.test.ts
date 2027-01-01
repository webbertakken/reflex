import { describe, expect, it } from 'vitest'
import { ByEvent } from './by-event.ts'
import type { ProjectEvent } from './project-event.ts'

const day: ProjectEvent = ['ticket', 'buy', 'day']
const month: ProjectEvent = ['ticket', 'buy', 'month']
const buy: ProjectEvent = ['ticket', 'buy']
const back: ProjectEvent = ['ticket', 'give back']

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
