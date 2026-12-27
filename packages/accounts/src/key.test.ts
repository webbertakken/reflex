import { describe, expect, it } from 'vitest'
import { Key } from './key.ts'

describe('a key', () => {
  it('says whose it is, and is never the same', () => {
    expect(Key.make('makers')).toMatch(/^reflex-makers-[\da-f]{64}$/)
    expect(Key.make('sites')).toMatch(/^reflex-sites-[\da-f]{64}$/)
    expect(Key.make('sites')).not.toBe(Key.make('sites'))
  })

  it('is kept as its digest', async () => {
    expect(await Key.digestOf('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })
})
