import { describe, expect, it } from 'vitest'
import { Lost } from './lost.ts'

describe('what somebody lost by an error', () => {
  it('is said of somebody, or of nobody where the makers say that nobody notices', () => {
    const noticed = 'nobody noticed, for it runs again in an hour'

    expect(Lost.says('could not open a room')).toBe('somebody could not open a room')
    expect(Lost.says(noticed)).toBe(noticed)
    expect(['could not open a room', noticed, null].map(Lost.isByNobody)).toEqual([
      false,
      true,
      false,
    ])
  })
})
