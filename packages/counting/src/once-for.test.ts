import { describe, expect, it, vi } from 'vitest'
import { onceFor } from './once-for.ts'

describe('what is worked out once for a thing', () => {
  it('is made the first time that it is asked for, and is the very same after that', () => {
    const make = vi.fn<(one: { word: string }) => { loud: string }>(({ word }) => ({
      loud: word.toUpperCase(),
    }))
    const loud = onceFor(make)
    const [boat, other] = [{ word: 'boat' }, { word: 'boat' }]

    expect(make).not.toHaveBeenCalled()
    expect(loud(boat)).toEqual({ loud: 'BOAT' })
    expect(loud(boat)).toBe(loud(boat))
    expect(make).toHaveBeenCalledTimes(1)

    expect(loud(other)).not.toBe(loud(boat))
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('may be nothing, which is not worked out again either', () => {
    const make = vi.fn<(one: object) => undefined>()
    const nothing = onceFor(make)
    const boat = {}

    expect([nothing(boat), nothing(boat)]).toEqual([undefined, undefined])
    expect(make).toHaveBeenCalledTimes(1)
  })
})
