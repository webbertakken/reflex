import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const HOUR = 3_600_000

const start = Date.parse('2026-12-01T00:00:00Z')

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify({ users: 'visitors', steps: ['/rooms'], sentences: [] }), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const ran = (version: string, hour: number, runs: number, errors = 0) => {
    const its = Array.from({ length: errors }, () => ({ step: '/rooms' }))
    const now = start + hour * HOUR
    const each =
      its.length === 0 ? [{ runs, errors: [] }] : its.map((one) => ({ runs: 1, errors: [one] }))
    for (const message of each) {
      kept.take(JSON.stringify({ place: 'server', version, by: 'person', ...message }), now)
    }
  }
  return { ...kept, ran }
}

// docs/specs/007-problems/problems.md, "On a server the hours count as well"
describe('a repair of errors that come many at a time', () => {
  it('is not proven by a silence as long as one from which they came back', () => {
    const ledger = open()
    ledger.ran('1.0.0', 0, 0, 11)
    ledger.ran('1.0.0', 15, 0, 5)
    const out = start + 16 * HOUR
    ledger.decide(1, 'repair', out)
    ledger.act(1, { does: 'take', agent: 'mender-1' }, out)
    ledger.act(1, { does: 'done', version: '1.0.1', agent: 'mender-1' }, out)

    // Their number alone would prove it after 3½ hours.
    ledger.ran('1.0.1', 16, 60)
    ledger.ran('1.0.1', 21, 60)
    expect(ledger.problem(1)).toMatchObject({
      pause: 14 * HOUR,
      standing: { state: 'being proven', lasts: 14 * HOUR },
    })

    ledger.ran('1.0.1', 30, 1)
    expect(ledger.problem(1)?.standing.state).toBe('proven')
  })
})
