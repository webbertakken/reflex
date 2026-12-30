import type { EventByDay } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { CameFor } from './came-for.ts'
import * as ferry from './ferry.ts'
import { Happenings } from './happenings.ts'

const visits = (kind: 'part' | 'page', path: string, count: number): EventByDay =>
  ferry.event(['visit', kind, path], ferry.course(0, count, 0))

const cameFor = (daily: readonly EventByDay[], since = ferry.today - 3) => {
  const there = ferry.thereWith({ daily, since, names: { names: [], groups: [] } })
  return CameFor.of(Happenings.of('ferry', there, 7, ferry.clock), there.names)
}

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('what people came for', () => {
  it('is each part by its visits, with its pages within it, for both are one visit', () => {
    const its = cameFor([
      visits('part', '/', 3),
      visits('part', '/tools', 9),
      visits('page', '/', 3),
      visits('page', '/tools/', 1),
      visits('page', '/tools/knots', 8),
    ])

    expect(its).toEqual({
      within: 'since 23 November',
      parts: [
        {
          name: 'Tools',
          within: null,
          at: 'visit/part/%2Ftools',
          visits: 9,
          pages: [
            { name: 'Knots', within: null, at: 'visit/page/%2Ftools%2Fknots', visits: 8 },
            { name: 'Overview', within: null, at: 'visit/page/%2Ftools%2F', visits: 1 },
          ],
          more: null,
        },
        { name: 'Home', within: null, at: 'visit/part/%2F', visits: 3, pages: [], more: null },
      ],
      more: null,
    })
  })

  it('has room for four pages of a part and for eight parts, and counts the others', () => {
    const its = cameFor([
      ...Array.from({ length: 9 }, (_, nth) => visits('part', `/part-${nth}`, 20 - nth)),
      ...Array.from({ length: 6 }, (_, nth) => visits('page', `/part-0/page-${nth}`, 9 - nth)),
    ])

    expect(its?.parts).toHaveLength(8)
    expect(its?.more).toBe('1 other part')
    expect(its?.parts[0]?.pages.map(({ name }) => name)).toEqual([
      'Page 0',
      'Page 1',
      'Page 2',
      'Page 3',
    ])
    expect(its?.parts[0]?.more).toBe('2 other pages')
  })

  it('has no page that says no more than its part, and nothing that nobody came for', () => {
    const its = cameFor([
      visits('part', '/room', 5),
      visits('page', '/room/[code]', 5),
      visits('part', '/news', 0),
      visits('part', '/help', 2),
      visits('page', '/help/ropes', 2),
      visits('part', '/about', 1),
    ])

    expect(its?.parts.map(({ name, pages }) => [name, ...pages.map((page) => page.name)])).toEqual([
      ['Room'],
      ['Help', 'Ropes'],
      ['About'],
    ])
  })

  it('is nothing where no page was visited', () => {
    expect(cameFor([ferry.sent])).toBeNull()
  })
})
