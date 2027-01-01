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

  it('is read once for as long as nobody says otherwise, for each page asks for it several times', () => {
    const kept = open().kept()
    kept?.takeNames(JSON.stringify({ names: [sold] }))
    const before = kept?.names()
    expect(kept?.names()).toBe(before)

    kept?.takeNames(JSON.stringify({ names: [day] }))
    expect(kept?.names()).toEqual({ names: [day], groups: [] })
    expect(before).toEqual({ names: [sold], groups: [] })
  })

  it('stays as it was when new names are refused, or when a word leaves the vocabulary', () => {
    const ledger = open()
    ledger.kept()?.takeNames(JSON.stringify({ names: [day] }))

    expect(ledger.kept()?.takeNames('{}')).toEqual({ refused: 'names has to be there' })
    ledger.publish(JSON.stringify({ users: 'visits' }), now)
    expect(ledger.kept()?.names()).toEqual({ names: [day], groups: [] })
  })
})

const pageCalled = (path: string, name: string) => ({
  events: [['visit', 'page', path]],
  name,
  means: 'Somebody read it.',
})

// docs/specs/006-counting/names.md, "A step"
describe('the name of a step', () => {
  const site = {
    users: 'visits',
    events: { visit: { page: ['/fares/', '/times', '/'] } },
    steps: ['/', '/fares', '/times', '/object/Quay'],
  }

  /** The problem of an error in this step, once its makers handed over these names. */
  const problemAt = (step: string, names: object) => {
    const ledger = Ledger.open(memory(), { atHome: false })
    ledger.publish(JSON.stringify(site), now)
    const kept = ledger.kept()
    kept?.takeNames(JSON.stringify({ names: [], ...names }))
    kept?.take(
      JSON.stringify({ place: 'browser', version: '1.0.0', by: 'person', errors: [{ step }] }),
      now,
    )
    return kept?.problem(1)
  }
  const calledAt = (step: string, names: object) => problemAt(step, names)?.called

  it('is what its makers call it', () => {
    const quay = { steps: ['/object/Quay'], name: 'the hall where people wait' }

    expect(calledAt('/object/Quay', { steps: [quay] })).toBe('the hall where people wait')
    expect(calledAt('/object/Quay', {})).toBeNull()
  })

  it('has beside it what somebody cannot do there, where its makers said so', () => {
    const quay = { steps: ['/object/Quay'], name: 'the hall where people wait' }
    const harm = 'could not see when their tram goes'

    expect(problemAt('/object/Quay', { steps: [{ ...quay, harm }] })).toMatchObject({ harm })
    expect(problemAt('/object/Quay', { steps: [quay] })).toMatchObject({ harm: null })
    expect(problemAt('/fares', { names: [pageCalled('/fares/', 'Fares')] })).toMatchObject({
      harm: null,
    })
  })

  it('has beside it that its errors come in no run, where its makers said so', () => {
    const quay = { steps: ['/object/Quay'], name: 'the hall where people wait' }
    const outside = problemAt('/object/Quay', { steps: [{ ...quay, outsideRuns: true }] })

    expect(outside).toMatchObject({ isOutsideRuns: true })
    expect(problemAt('/object/Quay', { steps: [quay] })).not.toHaveProperty('isOutsideRuns')
  })

  it('is that of its page, unless the step has one', () => {
    const names = [pageCalled('/fares/', 'Fares'), pageCalled('/times', 'Times')]
    const steps = [{ steps: ['/times'], name: 'the timetable' }]

    expect(calledAt('/fares', { names })).toBe('Fares')
    expect(calledAt('/times', { names, steps })).toBe('the timetable')
  })
})
