import { expect, it } from 'vitest'
import { Level } from './level.ts'

it('makes a fault from a warning on', () => {
  expect(Level.all.filter(Level.isGrave)).toEqual(['warn', 'error'])
  expect(Level.all.map(Level.rank)).toEqual([0, 1, 2, 3])
})
