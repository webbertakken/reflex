import { describe, expect, it } from 'vitest'
import { clock, now } from './ferry.ts'
import { Releases } from './releases.ts'
import { Stretch } from './stretch.ts'

const HOUR = 3_600_000

const everyHour = (many: number) =>
  Array.from({ length: many }, (_, nth) => ({ name: `2.${nth}`, cameOut: now - nth * HOUR }))

const of = (many: number, span: 1 | 365 = 1) =>
  Releases.of(everyHour(many), Stretch.of(now - 500 * HOUR, span, clock), 24)

// docs/specs/004-interface-design/parts.md, "Columns"
describe('the versions that came out', () => {
  it('are told one by one while there are few, and by how many hours had one of more', () => {
    expect(of(2)).toEqual([
      { ago: 0, says: '2.0' },
      { ago: 1, says: '2.1' },
    ])
    expect([Releases.areMany(of(8)), Releases.areMany(of(9))]).toEqual([false, true])
    expect(Releases.inShort(of(30), true)).toBe('New versions came out in 24 of these hours.')
    expect(Releases.inShort(of(9), false)).toBe('New versions came out on 9 of these days.')
  })

  it('are nothing of a year, for a week has more than anybody reads', () => {
    expect(of(9, 365)).toEqual([])
  })
})
