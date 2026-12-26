import { describe, expect, it } from 'vitest'
import { FactAt } from './fact-at.ts'

const month = 2026 * 12 + 10

describe('the address of a fact', () => {
  it.each([
    ['51/errors', { problem: 51, name: 'errors' }],
    ['7/after-repair', { problem: 7, name: 'after-repair' }],
    ['2026-11/used', { month, name: 'used' }],
    ['2026-11/came-back', { month, name: 'came-back' }],
    ['2026-11/three-months', { month, name: 'three-months' }],
    ['2026-W48/new', { week: 2969, name: 'new' }],
    ['2026-11-30/used', { day: 20_787, name: 'used' }],
  ] as const)('reads %s, and is written the same', (address, fact) => {
    expect(FactAt.read(address)).toEqual(fact)
    expect(FactAt.address(fact)).toBe(address)
  })

  it.each([
    '',
    '51',
    '51/',
    '51/used',
    '51/errors/',
    '051/errors',
    '0/errors',
    '2026-11/errors',
    '2026-13/used',
    '2026-11-31/used',
    '2026-W54/used',
    '2026-W48/three-months',
    '2026-11-30/three-months',
    'used',
    '/errors',
    '51/toString',
  ])('is not %j', (address) => {
    expect(FactAt.read(address)).toBeNull()
  })
})
