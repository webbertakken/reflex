import { Handover, type Chart } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { dots, scaleFor } from './dots.ts'

const HOUR = 3_600_000
const from = Date.parse('2026-12-25T09:00:00Z')

const hours = (count: number, happened: Record<number, number> = {}) =>
  Array.from({ length: count }, (_, hour) => happened[hour] ?? 0)

const chart = (about: Partial<Chart> = {}): Chart => ({
  from,
  begins: '09:00',
  came: hours(24, { 2: 1, 23: 3 }),
  missed: hours(24),
  ahead: hours(12),
  marks: [],
  says: Handover.lately(4, 0),
  ...about,
})

/** The lines of one kind of dot. */
const lines = (drawn: { readonly html: string }, kind: string): string | undefined =>
  new RegExp(`<path class="${kind}" d="([^"]*)"`).exec(drawn.html)?.[1]

const texts = ({ html }: { readonly html: string }) =>
  [...html.matchAll(/<text[^>]*>([^<]*)<\/text/g)].map(([, says]) => says)

const ground = (away: number) => lines(dots(chart(), 'small', away), 'away')

const wordsOf = (...marks: Chart['marks']) => texts(dots(chart({ marks }), 'large', from))

const mark = (hour: number, text: string, is: 'words' | 'version' = 'words') => ({
  at: from + hour * HOUR,
  says: [{ is, text }],
})

const anchorAt = (hour: number) =>
  /text-anchor="(\w+)" *>12:00/.exec(
    dots(chart({ marks: [mark(hour, '12:00')] }), 'large', from).html,
  )?.[1]

// parts.md, "The dots"
describe('the dots', () => {
  it('stand on top of each other in the hour in which an error came', () => {
    const drawn = dots(chart(), 'small', from)

    // One dot in the third hour, and three in the last, from the fourth row up.
    expect(lines(drawn, 'came')).toBe('M2 3v-0.2M23 3v-2.2')
    expect(drawn.html).toContain('aria-label="In the last 24 hours 4 errors came."')
  })

  it('are hollow on top of those for what did not come, and after now', () => {
    const missed = hours(24, { 2: 1, 5: 2 })
    const drawn = dots(chart({ missed, ahead: hours(12, { 0: 1 }) }), 'small', from + 4 * HOUR)

    expect(lines(drawn, 'missed')).toBe('M2 2v-0.2')
    expect(lines(drawn, 'missed then')).toBe('M5 3v-1.2')
    expect(lines(drawn, 'hole missed then')).toBe('M5 3v-1.2')
    expect(lines(drawn, 'ahead')).toBe('M24 3v-0.2')
  })

  it('leave out what there is none of', () => {
    const drawn = dots(chart(), 'small', from)

    expect(lines(drawn, 'missed')).toBeUndefined()
    expect(lines(drawn, 'ahead')).toBeUndefined()
  })

  it('stand for more errors when there are more than fit, and say for how many', () => {
    const many = chart({ came: hours(24, { 3: 1, 9: 24, 10: 23 }) })

    expect(texts(dots(many, 'large', from))[0]).toBe('2 errors')
    expect(texts(dots(chart(), 'large', from))[0]).toBe('1 error')
    expect(lines(dots(many, 'large', from), 'came')).toBe('M3 11v-0.2M9 11v-11.2M10 11v-11.2')
    // Those that came and those that did not share the height.
    const both = chart({ came: hours(24, { 3: 4 }), missed: hours(24, { 3: 4 }) })
    expect(lines(dots(both, 'small', from + 9 * HOUR), 'came')).toBe('M3 3v-1.2')
    expect(lines(dots(both, 'small', from + 9 * HOUR), 'missed')).toBe('M3 1v-1.2')
  })

  it('never stand higher than the chart is', () => {
    const drawn = dots(
      chart({ came: hours(24, { 3: 1 }), missed: hours(24, { 3: 11 }) }),
      'small',
      from + 9 * HOUR,
    )

    expect(lines(drawn, 'came')).toBe('M3 3v-0.2')
    expect(lines(drawn, 'missed')).toBe('M3 2v-2.2')
  })

  it('carry a part of an error over to the next hour, so that their sum is right', () => {
    const drawn = dots(chart({ ahead: hours(12).map(() => 0.4) }), 'small', from)

    // 4.8 errors in twelve hours.
    expect(lines(drawn, 'ahead')?.match(/M/g)).toHaveLength(5)
  })

  it('have a lighter ground for the hours that this person was away', () => {
    expect(ground(from + 14.2 * HOUR)).toBe('M13.5 -.5H23.5V4H13.5Z')
    expect(ground(from - 99 * HOUR)).toBe('M-0.5 -.5H23.5V4H-0.5Z')
    expect(ground(from + 24 * HOUR)).toBeUndefined()
  })
})

const wordsWith = (about: Partial<Chart>) => texts(dots(chart(about), 'large', from))

describe('the words of a chart', () => {
  it('name the first error, the version of the repair, and now', () => {
    expect(wordsOf(mark(3, '12:12'), mark(12, '1.0.5', 'version'))).toEqual([
      '1 error',
      'now',
      '1.0.5',
      '12:12',
    ])
    expect(dots(chart({ marks: [mark(12, '1.0.5', 'version')] }), 'large', from).html).toMatch(
      /x="33.33%" y="162" text-anchor="middle"\s+class="v"/,
    )
  })

  it('say what a hollow dot is, where there is one', () => {
    expect(wordsWith({})).not.toContain('to come')
    expect(wordsWith({ ahead: hours(12, { 3: 2 }) })).toContain('to come')
    expect(wordsWith({ missed: hours(24, { 9: 2 }) })).toContain('expected, none came')
  })

  it('do not touch each other', () => {
    expect(wordsOf(mark(9, '18:00'), mark(12, '1.0.5', 'version'))).toEqual([
      '1 error',
      'now',
      '1.0.5',
    ])
    expect(wordsOf(mark(23.5, '08:30'))).toEqual(['1 error', 'now'])
  })

  it('stay within the chart', () => {
    expect(anchorAt(1.9)).toBe('start')
    expect(anchorAt(2)).toBe('middle')
  })

  it('are left out where only the dots have room', () => {
    const [small, large] = (['small', 'large'] as const).map((size) => dots(chart(), size, from))

    expect(texts(dots(chart({ marks: [mark(3, '12:12')] }), 'small', from))).toEqual([])
    expect(small?.html).not.toContain('data-hours')
    expect(large?.html).toMatch(/data-from="09:00" data-hours="0 0 1 (0 ){20}3 (0 ?){12}"/)
  })
})

describe('the scale', () => {
  it.each([
    [0, 1],
    [12, 1],
    [12.1, 2],
    [97, 10],
    [121, 20],
    [1201, 200],
    [5_000_000, 416_667],
  ])('fits %d errors with one dot for %d', (fullest, scale) => {
    expect(scaleFor(fullest, 12)).toBe(scale)
  })
})
