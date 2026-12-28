import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Logo } from './logo.ts'

const drawn = readFileSync(
  new URL('../../../docs/assets/logo/favicon.svg', import.meta.url),
  'utf8',
).trim()

const shapesIn = (svg: string): readonly string[] =>
  [...svg.matchAll(/ (?:d|cx|cy|r|stroke-width)="[^"]*"/g)].map(([shape]) => shape)

describe('the logo', () => {
  it('is the drawing of docs/assets/logo in the tab of a browser', () => {
    expect(decodeURIComponent(Logo.icon.replace('data:image/svg+xml,', ''))).toBe(drawn)
  })

  it('has the same shapes on a page, and is silent there', () => {
    expect(shapesIn(Logo.mark.html)).toEqual(shapesIn(drawn))
    expect(Logo.mark.html).toContain('aria-hidden="true"')
  })
})
