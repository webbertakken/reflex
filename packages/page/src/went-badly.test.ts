import type { WentBadly } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { readOf } from './read-page.ts'
import { badlyOf } from './went-badly.ts'

const hours = Array.from({ length: 24 }, (_, nth) => [0, 8, 2][nth] ?? 0)

const badly: WentBadly = {
  held: null,
  heldKnownFrom: null,
  rows: [
    {
      name: 'Late',
      means: 'A ship was late.',
      count: 10,
      beside: 'the day before 4',
      madeOf: 'In fog 8, On ice 2',
      waited: null,
      hours,
      at: 'ship/late',
      ask: '2026-11-25/happened/ship/late',
      became: 'All but 2 of them left after all.',
      stands: null,
      when: 'The most between 16:00 and 17:00',
    },
    {
      name: 'Stuck',
      means: 'A crane stuck.',
      count: 1200,
      beside: null,
      madeOf: null,
      waited: null,
      hours,
      at: null,
      ask: null,
      became: null,
      stands: 'You left it at 600 a day.',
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
      /What went badly in 24 hours Late In fog 8, On ice 2\. All but 2 of them left after all\. Find out why 10 the day before 4 The most between 16:00 and 17:00 Stuck A crane stuck\. You left it at 600 a day\. 1,200/,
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

  it('says how long the longest of them took, and half of them', () => {
    const [row] = badly.rows
    const readWith = (half: string | null, timed: number | null) =>
      readOf(
        drawn({ rows: row ? [{ ...row, waited: { longest: 'up to 1 hour', half, timed } }] : [] }),
      )

    expect(readWith('half of them took 2 minutes or less', null)).toContain(
      'On ice 2. The longest took up to 1 hour, and half of them took 2 minutes or less. All but',
    )
    expect(readWith(null, 1200)).toContain(
      'The longest took up to 1 hour, by 1,200 that were timed.',
    )
  })

  it('says from when on it is known how long that was the day before', () => {
    const heldKnownFrom =
      'How long anybody waited the day before is not known yet. It is from 27 November on.'

    expect(readOf(drawn({ heldKnownFrom }))).toContain(`Lost: 1 ${heldKnownFrom}`)
  })

  it('names what has no room, and has no hours when nothing came', () => {
    expect(readOf(drawn())).toMatch(/Lost: 1 $/)
    expect(readOf(drawn({ rows: [], more: null, versions: [] }))).not.toContain('15:00')
  })
})
