import { describe, expect, it } from 'vitest'
import { Stranger } from './stranger.ts'

const of = (address?: string) =>
  Stranger.of(
    new Request('https://reflex.example', {
      headers: address === undefined ? {} : { 'cf-connecting-ip': address },
    }),
  )

describe('a stranger', () => {
  it.each([
    ['192.0.2.1', '192.0.2.1'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
    ['2001:db8:1:2::6', '2001:db8:1:2'],
    ['2001:db8::6', '2001:db8:0:0'],
    ['2001::a:b:c:d:e', '2001:0:0:a'],
    ['2001:db8::', '2001:db8:0:0'],
  ])('at %s is known as %s', (address, known) => {
    expect(of(address)).toBe(known)
  })

  it('without an address is one with all others that have none', () => {
    expect(of()).toBe('')
  })
})
