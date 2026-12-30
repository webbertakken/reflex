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
      before: 4,
      madeOf: 'In fog 8, On ice 2',
      timed: null,
      lasted: null,
      hours,
      at: 'ship/late',
      ask: '2026-11-25/happened/ship/late',
      became: 'All but 2 of them left after all.',
      when: 'The most between 16:00 and 17:00',
    },
    {
      name: 'Stuck',
      means: 'A crane stuck.',
      count: 1200,
      before: null,
      madeOf: null,
      timed: null,
      lasted: null,
      hours,
      at: null,
      ask: null,
      became: null,
      when: 'The most between 16:00 and 17:00',
    },
  ],
  more: 'Lost: 1',
  versions: [
    { name: '2.8.0', place: 0.25, at: '21:00' },
    { name: 'd0321615b86357853ee0b4af99674ee7944f7a00', place: 0.5, at: '03:00' },
  ],
  marks: ['15:00', '21:00', '03:00', '09:00'],
}

const drawn = (its: Partial<WentBadly> = {}) => badlyOf('mona/ferry', { ...badly, ...its }).html

// docs/specs/004-interface-design/parts.md, "The clock"
describe('the clock of what went badly', () => {
  it('has a row for each, with its number, its hours and what it means', () => {
    expect(readOf(drawn())).toMatch(
      /What went badly in 24 hours Late In fog 8, On ice 2\. All but 2 of them left after all\. Find out why 10 the day before 4 The most between 16:00 and 17:00 Stuck A crane stuck\. 1,200/,
    )
    expect(drawn()).toContain('<a href="/mona/ferry/happened/ship/late">Late</a>')
    expect(drawn()).toContain('href="/mona/ferry/2026-11-25/happened/ship/late">Find out why</a>')
    expect(drawn()).toContain('<h3>Stuck</h3>')
    expect(drawn()).toContain('aria-label="The most between 16:00 and 17:00"')
    // The worst hour is as high as the row, and the next a quarter of that.
    expect(drawn()).toContain('d="M15 32v-32M25 32v-8"')
  })

  it('has the versions where they came out, above the hours of the day', () => {
    expect(readOf(drawn())).toMatch(
      /New versions 2\.8\.0 at 21:00, d032161 at 03:00 2 15:00 21:00 03:00 09:00 now/,
    )
    expect(drawn()).toMatch(/<svg x="25.00%"[^]*<svg x="50.00%"/)
    expect(drawn({ versions: [] })).not.toContain('New versions')
  })

  it('says first how long it lasted, where that is known', () => {
    const [row] = badly.rows
    const html = drawn({ rows: row ? [{ ...row, lasted: 'about 14 hours' }] : [] })

    expect(readOf(html)).toContain('Find out why 14 hours 10 times the day before 4 The most')
    // A few long ones among many would otherwise read as if each took that long.
    expect(
      readOf(drawn({ rows: row ? [{ ...row, lasted: 'over 14 hours', timed: 4 }] : [] })),
    ).toContain('over 14 hours 10 times, 4 of them timed')
  })

  it('leaves the time to the top of the page where that has all of it', () => {
    const [row] = badly.rows
    const held = { lasted: 'about 14 hours', before: null, when: null, whose: null }
    const rows = row ? [{ ...row, lasted: 'about 14 hours' }] : []

    expect(readOf(drawn({ rows, held: { ...held, most: null } }))).not.toContain('14 hours')
    expect(
      readOf(drawn({ rows, held: { ...held, most: { name: 'Late', lasted: 'nearly all' } } })),
    ).toContain('14 hours')
  })

  it('names what has no room, and has no hours when nothing came', () => {
    expect(readOf(drawn())).toMatch(/Lost: 1 $/)
    expect(readOf(drawn({ rows: [], more: null, versions: [] }))).not.toContain('15:00')
  })
})
