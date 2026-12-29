import { describe, expect, it } from 'vitest'
import { FactAt } from './fact-at.ts'

const month = 2026 * 12 + 10

describe('the address of a fact', () => {
  it.each([
    ['51/errors', { problem: 51, name: 'errors' }],
    ['7/after-repair', { problem: 7, name: 'after-repair' }],
    ['errors/12', { fault: 12, name: 'lines' }],
    ['measured/opening-st%C3%A4dte', { measurement: 'opening-städte', name: 'measured' }],
    ['2026-11/used', { month, name: 'used' }],
    ['2026-11/came-back', { month, name: 'came-back' }],
    ['2026-11/three-months', { month, name: 'three-months' }],
    ['2026-W48/new', { week: 2969, name: 'new' }],
    ['2026-11-30/used', { day: 20_787, name: 'used' }],
    ['2026-11/folders', { month, name: 'folders' }],
    ['2026-11/folders/terminal', { month, name: 'folders', way: 'terminal' }],
    ['2026-11/used/by%20hand', { month, name: 'used', way: 'by hand' }],
    ['2026-11/happened/page/close', { month, name: 'happened', event: ['page', 'close'] }],
    [
      '2026-W48/happened/build/end/a%2Fb%3F',
      { week: 2969, name: 'happened', event: ['build', 'end', 'a/b?'] },
    ],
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
    '2026-W48/folders',
    '2026-W48/used/terminal',
    '2026-11/new/terminal',
    '2026-11/used/',
    '2026-11/used/terminal/more',
    '2026-11/used/%E0%A4%A',
    '2026-11/happened',
    '2026-11/happened/build',
    '2026-11/happened/build/end/badly/more',
    '51/happened/build/end',
    '51/errors/more',
    '2026-11-30/three-months',
    'used',
    'measured',
    'measured/',
    'measured/opening/more',
    '/errors',
    '51/toString',
  ])('is not %j', (address) => {
    expect(FactAt.read(address)).toBeNull()
  })
})
