import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)

// docs/specs/006-counting/changes.md, "When it began"
describe('the versions that came out', () => {
  it('are told once each, from a moment on, in the order in which they came', () => {
    const ledger = Ledger.open(memory(), { atHome: false })
    ledger.publish(JSON.stringify({ users: 'visits' }), at('2026-12-01T00:00'))
    const tell = (moment: string, place: string, version: string) =>
      expect(
        ledger
          .kept()
          ?.take(JSON.stringify({ place, version, by: 'person', events: [] }), at(moment)),
      ).toMatchObject({ counted: true })
    tell('2026-12-20T10:00', 'server', '1.0.0')
    tell('2026-12-20T10:00', 'server', '1.1.0')
    tell('2026-12-28T10:20', 'server', '1.2.0')
    tell('2026-12-28T10:10', 'browser', '1.1.0')
    tell('2026-12-28T10:40', 'browser', '1.2.0')
    tell('2026-12-28T10:05', 'server', '1.3.0')

    expect(ledger.kept()?.versionsSince(at('2026-12-28T10:05'))).toEqual([
      { name: '1.3.0', cameOut: at('2026-12-28T10:05') },
      { name: '1.2.0', cameOut: at('2026-12-28T10:20') },
    ])
    expect(ledger.kept()?.versionsSince(at('2026-12-28T10:21'))).toEqual([])
  })
})
