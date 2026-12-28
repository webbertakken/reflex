import { describe, expect, it } from 'vitest'
import { Strangers } from './strangers.ts'

const MINUTE = 60_000

/** Strangers of whom the one at this address has sent all that it may. */
const afterAllOf = (address: string, now = () => 5 * MINUTE) => {
  const strangers = Strangers.count(now)
  const waits = Array.from({ length: 60 }, () => strangers.waitOf(address))
  expect(new Set(waits)).toEqual(new Set([0]))
  return strangers
}

describe('a stranger', () => {
  it('may send 60 requests a minute, and waits for the next minute after that', () => {
    const clock = { now: 5 * MINUTE + 15_000 }
    const { waitOf } = afterAllOf('192.0.2.1', () => clock.now)

    expect(waitOf('192.0.2.1')).toBe(45)
    clock.now += 45_000
    expect(waitOf('192.0.2.1')).toBe(0)
  })

  it('may send more where that is said, and is counted all the same', () => {
    const { waitOf } = afterAllOf('192.0.2.1')

    expect(waitOf('192.0.2.1', 62)).toBe(0)
    expect(waitOf('192.0.2.1', 62)).toBe(0)
    expect(waitOf('192.0.2.1', 62)).toBe(60)
  })

  it.each([
    ['192.0.2.1', '::ffff:192.0.2.1'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::7'],
    ['2001:db8::6', '2001:db8:0:0:1::'],
    ['2001::a:b:c:d:e', '2001:0:0:a::'],
    ['', ''],
  ])('at %s is the same one as at %s', (one, same) => {
    expect(afterAllOf(one).waitOf(same)).toBe(60)
  })

  it.each([
    ['192.0.2.1', '192.0.2.2'],
    ['::ffff:192.0.2.1', '::ffff:192.0.2.2'],
    ['2001:db8:1:2::6', '2001:db8:1:3::6'],
    ['2001:db8::6', '2001:db8:0:1::6'],
    ['', '192.0.2.1'],
  ])('at %s is another one than at %s', (one, other) => {
    expect(afterAllOf(one).waitOf(other)).toBe(0)
  })
})

describe('a stranger who has sent all', () => {
  it('is known without one more request, until the minute is over', () => {
    const clock = { now: 5 * MINUTE }
    const strangers = afterAllOf('192.0.2.1', () => clock.now)

    expect(strangers.isSpent('192.0.2.1')).toBe(false)
    strangers.waitOf('192.0.2.1')
    expect(strangers.isSpent('192.0.2.1')).toBe(true)
    expect(strangers.isSpent('192.0.2.2')).toBe(false)
    clock.now += MINUTE
    expect(strangers.isSpent('192.0.2.1')).toBe(false)
  })
})
