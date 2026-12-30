import type { WentBadly } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { readOf } from './read-page.ts'
import { badlyOf } from './went-badly.ts'

const hours = Array.from({ length: 24 }, (_, nth) => [0, 8, 2][nth] ?? 0)

const badly: WentBadly = {
  held: null,
  rows: [
    {
      name: 'Late',
      means: 'A ship was late.',
      count: 10,
      madeOf: 'In fog 8, On ice 2',
      lasted: null,
      hours,
      at: 'ship/late',
      when: 'The most between 16:00 and 17:00',
    },
    {
      name: 'Stuck',
      means: 'A crane stuck.',
      count: 1200,
      madeOf: null,
      lasted: null,
      hours,
      at: null,
      when: 'The most between 16:00 and 17:00',
    },
  ],
  more: 'Lost: 1',
  spared: 'Sunk, On fire',
  versions: [0.25, 0.5],
  lastVersion: 'The last one at 03:00',
  marks: ['15:00', '21:00', '03:00', '09:00'],
}

const drawn = (its: Partial<WentBadly> = {}) => badlyOf('mona/ferry', { ...badly, ...its }).html

// docs/specs/004-interface-design/parts.md, "The clock"
describe('the clock of what went badly', () => {
  it('has a row for each, with its number, its hours and what it means', () => {
    expect(readOf(drawn())).toMatch(
      /What went badly in 24 hours Late In fog 8, On ice 2\. 10 The most between 16:00 and 17:00 Stuck A crane stuck\. 1,200/,
    )
    expect(drawn()).toContain('<a href="/mona/ferry/happened/ship/late">Late</a>')
    expect(drawn()).toContain('<h3>Stuck</h3>')
    expect(drawn()).toContain('aria-label="The most between 16:00 and 17:00"')
    // The worst hour is as high as the row, and the next a quarter of that.
    expect(drawn()).toContain('d="M15 32v-32M25 32v-8"')
  })

  it('has the versions where they came out, above the hours of the day', () => {
    expect(readOf(drawn())).toMatch(
      /New versions 2 The last one at 03:00 15:00 21:00 03:00 09:00 now/,
    )
    expect(drawn()).toContain('aria-label="The last one at 03:00"')
    expect(drawn()).toMatch(/<svg x="25.00%"[^]*<svg x="50.00%"/)
    expect(drawn({ versions: [], lastVersion: null })).not.toContain('New versions')
  })

  it('says first how long it lasted, where that is known', () => {
    const [row] = badly.rows
    const html = drawn({ rows: row ? [{ ...row, lasted: 'about 14 hours' }] : [] })

    expect(readOf(html)).toContain('On ice 2. 14 hours 10 times')
  })

  it('says what did not happen, and has no hours when nothing did', () => {
    expect(readOf(drawn())).toContain('Lost: 1 Nothing of Sunk, On fire.')

    const calm = readOf(drawn({ rows: [], more: null, versions: [], lastVersion: null }))
    expect(calm).toContain('Nothing of Sunk, On fire.')
    expect(calm).not.toContain('15:00')
    expect(readOf(drawn({ spared: null }))).not.toContain('Nothing')
  })
})
