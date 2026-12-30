import type { CameFor } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { rankingOf } from './ranking.ts'
import { readOf } from './read-page.ts'

const page = (name: string, visits: number, within: string | null = null) => ({
  name,
  within,
  at: `visit/page/${name}`,
  visits,
  isBroken: name === 'Hook',
})

const cameFor: CameFor = {
  says: 'Tools 40, Home 20.',
  within: 'since 23 November',
  parts: [
    {
      ...page('Tools', 40),
      pages: [page('Knots', 10), page('Hook', 1, 'home port, cranes')],
      more: '3 other pages',
    },
    { ...page('Home', 20), pages: [], more: null },
    { ...page('Help', 0.01), pages: [page('Ropes', 0.01)], more: null },
  ],
  more: null,
}

// docs/specs/004-interface-design/parts.md, "The ranking"
describe('the ranking of what people came for', () => {
  const { html } = rankingOf('mona/ferry', cameFor, true)

  it('has each page within its part, and leads to what is counted of it', () => {
    expect(readOf(html)).toContain('What people came for visits since 23 November')
    expect(readOf(html)).toMatch(
      /Tools 40 Knots 10 Hook An error came here home port, cranes 1 3 other pages Home 20/,
    )
    expect(html).toMatch(/<a href="\/mona\/ferry\/happened\/visit\/page\/Knots">Knots<\/a/)
  })

  it('has bars that can be held against each other, and none that nobody sees', () => {
    const wide = [...html.matchAll(/<rect width="(\d+)"/g)].map(([, width]) => Number(width))

    expect(wide).toEqual([100, 25, 3, 50, 1, 1])
  })

  it('marks a page on which something broke, also aloud', () => {
    expect(html.match(/class="broken"/g)).toHaveLength(1)
    expect(html).toMatch(/>Hook<\/a\s*><svg\s+class="broken"[^>]*aria-label="An error came here"/)
  })

  it('says of a tool only which of its pages were opened', () => {
    expect(readOf(rankingOf('ferry', cameFor, false).html)).toContain(
      'Which pages were opened Tools 40, Home 20. Tools',
    )
  })

  it('says how many parts have no room', () => {
    expect(rankingOf('ferry', { ...cameFor, more: '2 other parts' }, true).html).toContain(
      '2 other parts',
    )
  })
})
