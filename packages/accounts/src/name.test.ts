import { describe, expect, it } from 'vitest'
import { Name } from './name.ts'

describe('the name of an account', () => {
  it.each(['mona', 'a', '3-masts', 'x'.repeat(40)])('may be %s', (name) => {
    expect(Name.isOne(name)).toBe(true)
  })

  it.each(['', 'Mona', '-mona', 'mona_l', 'mo na', 'mona/x', 'mona\n', 'queue', 'x'.repeat(41)])(
    'may not be %j',
    (name) => {
      expect(Name.isOne(name)).toBe(false)
    },
  )

  it.each([
    ['Mona-Lisa', 'mona-lisa'],
    ['mona_studio', 'mona-studio'],
  ])('is proposed for %s from that at GitHub', (login, name) => {
    expect(Name.proposedFor(login)).toBe(name)
    expect(Name.isOne(name)).toBe(true)
  })
})
