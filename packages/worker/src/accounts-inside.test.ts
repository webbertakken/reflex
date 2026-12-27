import { memory } from '@reflex/ledger/memory'
import { describe, expect, it } from 'vitest'
import { AccountsInside } from './accounts-inside.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const mona = { number: 583231, name: 'mona' }

describe('an account that somebody opens by themselves', () => {
  it('is one for each, also when they press twice', () => {
    const inside = AccountsInside.on(memory())

    expect(inside.openOwn('mona', mona, now)).toEqual({ opened: true })
    expect(inside.openOwn('mona-2', mona, now)).toEqual({ refused: 'you have opened one already' })
  })
})
