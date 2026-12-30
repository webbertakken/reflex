import { memory } from '@reflex/ledger/memory'
import { describe, expect, it } from 'vitest'
import { Accounts } from './accounts.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const HOUR = 3_600_000

const mona = () => {
  const accounts = Accounts.on(memory())
  accounts.open('mona', { people: [{ number: 1, name: 'mona' }], by: null }, now)
  accounts.enlist('mona', 'harbour', now)
  accounts.enlist('mona', 'tram', now)
  accounts.keepKey('mona', 'makers', 'old', now)
  const usesOf = (at = now + 24 * HOUR) => {
    const { makers } = accounts.whole('mona', at).keys
    return { new: makers?.uses, old: makers?.olderUses }
  }
  return { ...accounts, usesOf }
}

// docs/specs/014-accounts/accounts.md, "Its keys"
describe('where a key was used', () => {
  it('is each project and the list of all tasks, the last one first', () => {
    const { openedBy, usesOf } = mona()
    openedBy('old', now, 'harbour')
    openedBy('old', now + 1, 'tram')
    openedBy('old', now + 2)

    expect(usesOf().new).toEqual([
      { project: null, at: now + 2 },
      { project: 'tram', at: now + 1 },
      { project: 'harbour', at: now },
    ])
  })

  it('is no project that is not there, however a key is used', () => {
    const { openedBy, end, usesOf } = mona()
    openedBy('old', now, 'ferry')
    openedBy('none', now, 'harbour')
    openedBy('old', now, 'tram')
    end('mona', 'tram', now)

    expect(usesOf().new).toEqual([])
  })

  it('is written down once an hour, for a busy key is used without end', () => {
    const { openedBy, usesOf } = mona()
    openedBy('old', now, 'tram')
    openedBy('old', now + HOUR - 1, 'tram')
    expect(usesOf().new).toEqual([{ project: 'tram', at: now }])

    openedBy('old', now + HOUR, 'tram')
    expect(usesOf().new).toEqual([{ project: 'tram', at: now + HOUR }])
  })

  it('is told of the old key apart, at once after there is a new one', () => {
    const { openedBy, keepKey, endOldKeys, usesOf } = mona()
    openedBy('old', now, 'harbour')
    openedBy('old', now, 'tram')
    keepKey('mona', 'makers', 'new', now + 5)
    openedBy('new', now + 6, 'harbour')
    openedBy('old', now + 7, 'tram')

    expect(usesOf(now + 8)).toEqual({
      new: [{ project: 'harbour', at: now + 6 }],
      old: [
        { project: 'tram', at: now + 7 },
        { project: 'harbour', at: now },
      ],
    })
    endOldKeys('mona', 'makers')
    expect(usesOf(now + 8)).toEqual({ new: [{ project: 'harbour', at: now + 6 }], old: [] })
  })
})
