import { expect, it } from 'vitest'
import { levelIn } from './level-in.ts'

it('reads how grave a row is, and fails at once when it does not say', () => {
  expect([0, 1, 2, 3].map((level) => levelIn({ level }))).toEqual([
    'debug',
    'info',
    'warn',
    'error',
  ])
  expect(() => levelIn({ level: 4 })).toThrow('level is no level')
})
