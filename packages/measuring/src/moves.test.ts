import { describe, expect, it } from 'vitest'
import type { Measured } from './measured.ts'
import { Moves } from './moves.ts'

const those = (...all: readonly number[]): readonly Measured[] => all.map((is) => ({ is }))

const CALM = those(54, 51, 53, 55, 52, 54, 50, 53)
const WORSE = those(97, 101, 98, 99, 102)

// docs/specs/015-measurements/measurements.md, "When it moved"
describe('what moved', () => {
  it('is a line that goes on elsewhere', () => {
    expect(Moves.stretches([...CALM, ...WORSE])).toEqual([
      { from: 0, to: 7, middle: { is: 53 } },
      { from: 8, to: 12, middle: { is: 99 } },
    ])
  })

  it('is looked for on each side again', () => {
    const stretches = Moves.stretches([
      ...CALM,
      ...WORSE,
      ...WORSE,
      ...those(200, 201, 202, 203, 204, 205, 206, 207),
    ])

    expect(stretches.map(({ from, to }) => [from, to])).toEqual([
      [0, 7],
      [8, 17],
      [18, 25],
    ])
  })

  it('is nothing as long as there are few rounds', () => {
    expect(Moves.stretches([])).toEqual([])
    expect(Moves.stretches(those(5))).toEqual([{ from: 0, to: 0, middle: { is: 5 } }])
    expect(Moves.stretches(those(5, 5, 5, 90, 90))).toHaveLength(1)
    expect(Moves.stretches(those(5, 6, 7, 90, 91, 92))).toHaveLength(1)
  })

  it('is nothing when it came and went again', () => {
    expect(Moves.stretches([...CALM, ...WORSE, ...CALM])).toHaveLength(1)
  })

  it('is not one wild round, nor what always is the same', () => {
    expect(Moves.stretches([...CALM, ...those(900), ...CALM])).toHaveLength(1)
    expect(Moves.stretches(those(...Array.from({ length: 40 }, () => 7)))).toHaveLength(1)
  })

  it('is not what goes less far than it does from one round to the next', () => {
    const wild = those(50, 100, 50, 100, 50, 100, 50, 100, 90, 190, 90, 190, 90, 190, 90, 190)
    const little = those(...Array.from({ length: 20 }, (_, nth) => (nth < 10 ? 100 : 105)))

    expect(Moves.stretches(wild)).toHaveLength(1)
    expect(Moves.stretches(little)).toHaveLength(1)
  })

  it('may be from or to a bound, and from or to nothing', () => {
    const under: readonly Measured[] = Array.from({ length: 8 }, () => ({ under: 50 }))
    const none = those(0, 0, 0, 0, 0, 0, 0, 0)

    expect(Moves.stretches([...under, ...WORSE]).map(({ middle }) => middle)).toEqual([
      { under: 50 },
      { is: 99 },
    ])
    expect(Moves.stretches([...none, ...those(4, 5, 4, 5, 4)]).map(({ from }) => from)).toEqual([
      0, 8,
    ])
    expect(Moves.stretches(none)).toHaveLength(1)
  })

  it('is the same whenever somebody asks', () => {
    const all = [...CALM, ...WORSE, ...CALM, ...WORSE]

    expect(Moves.stretches(all)).toEqual(Moves.stretches(all))
  })

  it('is hardly ever chance', () => {
    const near = Array.from({ length: 60 }, (_, nth) => 50 + ((nth * 37) % 60))
    const mixed = Array.from({ length: 40 }, (_, turn) =>
      those(...near.map((_one, nth) => near[(nth * 7 + turn * 11 + nth * nth) % 60] ?? 0)),
    )

    expect(mixed.filter((all) => Moves.stretches(all).length > 1).length).toBeLessThan(3)
  })
})

describe('how far something swings', () => {
  it('is the middle of its steps, in times', () => {
    expect(Moves.swing(those(100, 50, 60, 60))).toBeCloseTo(1.2)
    expect(Moves.swing(those(0, 4))).toBe(2)
  })

  it('is not known of one round', () => {
    expect(Moves.swing(those(100))).toBeNull()
  })
})
