import { describe, expect, it } from 'vitest'
import { People } from './people.ts'

describe('the people who are let in', () => {
  it('are named by their numbers', () => {
    expect(People.read(' 583231  1024025\n')).toEqual({
      numbers: new Set([583231, 1024025]),
      wrong: [],
    })
  })

  it('are none of what is no number, and nobody when nobody is named', () => {
    expect(People.read('mona 0 -1 1.5 12 12x 1234567890123456')).toEqual({
      numbers: new Set([12]),
      wrong: ['mona', '0', '-1', '1.5', '12x', '1234567890123456'],
    })
    expect(People.read(undefined)).toEqual({ numbers: new Set(), wrong: [] })
  })
})
