import type { CameFor } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { rankingOf } from './ranking.ts'
import { readOf } from './read-page.ts'

const page = (name: string, visits: number, within: string | null = null) => ({
  name,
  within,
  at: `visit/page/${name}`,
  visits,
  broken: name === 'Hook' ? { number: 7, says: 'A crane did not load' } : null,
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
  several: null,
}

// docs/specs/004-interface-design/parts.md, "The ranking"
describe('the ranking of what people came for', () => {
  const { html } = rankingOf('mona/ferry', cameFor, true)

  it('has each page within its part, and leads to what is counted of it', () => {
    expect(readOf(html)).toContain('What people came for visits since 23 November')
    expect(readOf(html)).toMatch(
      /Tools 40 Knots 10 Hook home port, cranes A crane did not load 1 3 other pages Home 20/,
    )
    expect(html).toMatch(/<a href="\/mona\/ferry\/happened\/visit\/page\/Knots">Knots<\/a/)
  })

  it('has bars that can be held against each other, and none that nobody sees', () => {
    const wide = [...html.matchAll(/<rect width="(\d+)"/g)].map(([, width]) => Number(width))

    expect(wide).toEqual([100, 25, 3, 50, 1, 1])
  })

  it('says what broke on a page, and leads there', () => {
    expect(html.match(/class="broken"/g)).toHaveLength(1)
    expect(html).toMatch(/<a class="broken" href="\/mona\/ferry\/7"/)
  })

  it('says of a tool only which of its pages were opened', () => {
    expect(readOf(rankingOf('ferry', cameFor, false).html)).toContain(
      'Which pages were opened By visits since 23 November: Tools 40, Home 20. Tools',
    )
  })

  it('says why pages come to more than their part, where they do', () => {
    const several = 'A visit that opened several pages stands at each of them.'

    expect(readOf(rankingOf('ferry', { ...cameFor, several }, true).html)).toContain(several)
    expect(html).not.toContain('several')
  })

  it('says how many parts have no room', () => {
    expect(rankingOf('ferry', { ...cameFor, more: '2 other parts' }, true).html).toContain(
      '2 other parts',
    )
  })
})
