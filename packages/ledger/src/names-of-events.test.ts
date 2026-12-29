import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const now = Date.parse('2026-12-29T10:00Z')
const vocabulary = { users: 'visits', events: { ticket: { buy: ['day', 'month'] } } }

const sold = { events: [['ticket', 'buy']], name: 'Tickets', means: 'Somebody bought a ticket.' }
const day = { ...sold, events: [['ticket', 'buy', 'day']], name: 'Day tickets' }

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), now)
  return ledger
}

// docs/specs/006-counting/names.md
describe('what the events of a project are called', () => {
  it('is nothing until its makers say so, and then the last that they said', () => {
    const ledger = open()
    expect(ledger.kept()?.names()).toEqual({ names: [], groups: [] })

    expect(ledger.kept()?.takeNames(JSON.stringify({ names: [sold] }))).toEqual({
      events: 2,
      without: [],
    })
    expect(ledger.kept()?.takeNames(JSON.stringify({ names: [day] }))).toEqual({
      events: 2,
      without: [['ticket', 'buy', 'month']],
    })
    expect(ledger.kept()?.names()).toEqual({ names: [day], groups: [] })
  })

  it('stays as it was when new names are refused, or when a word leaves the vocabulary', () => {
    const ledger = open()
    ledger.kept()?.takeNames(JSON.stringify({ names: [day] }))

    expect(ledger.kept()?.takeNames('{}')).toEqual({ refused: 'names has to be there' })
    ledger.publish(JSON.stringify({ users: 'visits' }), now)
    expect(ledger.kept()?.names()).toEqual({ names: [day], groups: [] })
  })
})
