import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const now = Date.parse('2026-12-26T10:00:00Z')

const words = "can't load [file]"
const vocabulary = { users: 'visits', steps: ['/start'], sentences: [{ words, owner: 'project' }] }
const errors = { problem: 1, name: 'errors' } as const
const lastMonth = { month: 2026 * 12 + 10, name: 'used' } as const
const agent = 'mender-1'

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), now - 70 * 86_400_000)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const visit = { place: 'browser', version: '1.0.0', by: 'person', runs: 1 }
  kept.take(JSON.stringify(visit), now - 30 * 86_400_000)
  kept.take(JSON.stringify({ ...visit, errors: [{ step: '/start', words }] }), now)
  return kept
}

// docs/specs/008-tasks/tasks.md, "Whoever listens"
describe('a new task', () => {
  it('has yet to be told, with what it is about, until it was', () => {
    const ledger = open()
    expect(ledger.untold()).toEqual([])

    ledger.decide(1, 'repair', now)
    ledger.askWhy(errors, now + 1)
    ledger.askWhy(lastMonth, now + 2)
    const about = { step: '/start', sentence: { words, owner: 'project' } }
    expect(ledger.untold()).toMatchObject([
      { id: 1, put: now, users: 'visits', problem: 1, about },
      { id: 2, put: now + 1, why: { fact: errors, value: 1, about } },
      { id: 3, put: now + 2, why: { fact: lastMonth, value: 1, about: null } },
    ])

    ledger.told(2, now + 3)
    expect(ledger.untold().map(({ id }) => id)).toEqual([1, 3])
  })

  it('is new no more once an agent had it, or a person took it back', () => {
    const ledger = open()
    ledger.decide(1, 'repair', now)
    ledger.told(1, now)
    ledger.act(1, { does: 'take', agent }, now)
    ledger.act(1, { does: 'give back', agent, why: 'I may not.' }, now)
    ledger.askWhy(errors, now)
    ledger.actOnWhy(errors, { does: 'take', agent }, now)
    ledger.askWhy(lastMonth, now)
    ledger.actOnWhy(lastMonth, { does: 'take back' }, now)

    expect(ledger.untold()).toEqual([])
  })
})
