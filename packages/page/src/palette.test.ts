import { describe, expect, it } from 'vitest'
import { Palette } from './palette.ts'

type Motif = Readonly<Record<keyof typeof Palette.dark, string>>

/** How light a colour is: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance */
const lightness = (colour: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map((at) => Number.parseInt(colour.slice(at, at + 2), 16) / 255)
    .map((part) => (part <= 0.040_45 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

const contrast = (one: string, other: string): number => {
  const [darker = 0, lighter = 0] = [lightness(one), lightness(other)].toSorted((a, b) => a - b)
  return (lighter + 0.05) / (darker + 0.05)
}

const TEXT = ['ink', 'quiet', 'faint', 'good', 'bad', 'key', 'you'] as const
const SHAPES = ['missed', 'ahead', 'edge'] as const
const GROUNDS = ['page', 'raised', 'away'] as const

const tooFaint = (motif: Motif, names: readonly (keyof Motif)[], least: number): string[] =>
  GROUNDS.flatMap((ground) =>
    names
      .filter((name) => contrast(motif[name], motif[ground]) < least)
      .map((name) => `${name} on ${ground}`),
  )

describe.each(Object.entries(Palette))('the %s colours', (_, motif) => {
  it('can be read on every ground', () => {
    expect(tooFaint(motif, TEXT, 4.5)).toEqual([])
    expect(contrast(motif['on-you'], motif.you)).toBeGreaterThan(4.5)
    expect(contrast(motif['on-good'], motif.good)).toBeGreaterThan(4.5)
    expect(contrast(motif.ink, motif.calm)).toBeGreaterThan(4.5)
  })

  it('can be told from every ground where they are a shape', () => {
    expect(tooFaint(motif, SHAPES, 3)).toEqual([])
  })

  it('would not pass if one of them were too faint', () => {
    expect(tooFaint({ ...motif, ink: motif.line }, ['ink'], 4.5)).toHaveLength(3)
  })
})
