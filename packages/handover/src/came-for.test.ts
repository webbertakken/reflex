import type { EventByDay } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Broken, CameFor } from './came-for.ts'
import * as ferry from './ferry.ts'
import { Happenings } from './happenings.ts'

const visits = (kind: 'part' | 'page', path: string, count: number): EventByDay =>
  ferry.event(['visit', kind, path], ferry.course(0, count, 0))

const cameFor = (
  daily: readonly EventByDay[],
  since = ferry.today - 3,
  broken?: ReadonlyMap<string, Broken>,
) => {
  const there = ferry.thereWith({ daily, since, names: { names: [], groups: [] } })
  return CameFor.of(Happenings.of('ferry', there, 7, ferry.clock), there.names, broken)
}

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('what people came for', () => {
  it('has no row for a part with one visit, but where nothing had more, or something broke', () => {
    const [tools, notes] = [visits('part', '/tools', 9), visits('part', '/notes', 1)]
    const hook = visits('page', '/notes/hook', 1)
    const broken = new Map([['/notes/hook', { number: 3, says: 'It broke.' }]])
    const partsOf = (...asked: Parameters<typeof cameFor>) =>
      cameFor(...asked)?.parts.map(({ name }) => name)

    expect(cameFor([tools, notes])).toMatchObject({
      parts: [{ name: 'Tools' }],
      more: '1 other part',
    })
    expect(partsOf([notes])).toEqual(['Notes'])
    expect(partsOf([tools, notes, hook], undefined, broken)).toEqual(['Tools', 'Notes'])
  })

  it('has no row for a page with one visit, but for one that is broken', () => {
    const daily = [
      visits('part', '/tools', 9),
      visits('page', '/tools/knots', 8),
      visits('page', '/tools/miles', 1),
      visits('page', '/tools/tides', 1),
    ]
    const broken = new Map([['/tools/tides', { number: 3, says: 'It broke.' }]])

    expect(cameFor(daily)?.parts[0]).toMatchObject({
      pages: [{ name: 'Knots' }],
      more: '2 other pages',
    })
    expect(cameFor(daily, undefined, broken)?.parts[0]).toMatchObject({
      pages: [{ name: 'Knots' }, { name: 'Tides' }],
      more: '1 other page',
    })
  })

  it('says why its pages come to more than a part, for one visit opens several', () => {
    const [tools, knots] = [visits('part', '/tools', 9), visits('page', '/tools/knots', 8)]

    expect(cameFor([tools, knots, visits('page', '/tools/', 2)])?.several).toMatch(/^A visit that/)
    expect(cameFor([tools, knots, visits('page', '/tools/', 1)])?.several).toBeNull()
  })

  it('is each part by its visits, with its pages within it, for both are one visit', () => {
    const its = cameFor([
      visits('part', '/', 3),
      visits('part', '/tools', 9),
      visits('page', '/', 3),
      visits('page', '/tools/', 2),
      visits('page', '/tools/knots', 8),
    ])

    expect(its).toEqual({
      says: 'Tools 9, Home 3.',
      within: 'since 23 November',
      parts: [
        {
          name: 'Tools',
          within: null,
          broken: null,
          at: 'visit/part/%2Ftools',
          visits: 9,
          pages: [
            {
              name: 'Knots',
              within: null,
              broken: null,
              at: 'visit/page/%2Ftools%2Fknots',
              visits: 8,
            },
            {
              name: 'Overview',
              within: null,
              broken: null,
              at: 'visit/page/%2Ftools%2F',
              visits: 2,
            },
          ],
          more: null,
        },
        {
          name: 'Home',
          within: null,
          broken: null,
          at: 'visit/part/%2F',
          visits: 3,
          pages: [],
          more: null,
        },
      ],
      more: null,
      several:
        'A visit that opened several pages of a part is counted at each of them, and once at the part.',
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
      visits('part', '/about', 2),
    ])

    expect(its?.parts.map(({ name, pages }) => [name, ...pages.map((page) => page.name)])).toEqual([
      ['Room'],
      ['Help', 'Ropes'],
      ['About'],
    ])
  })

  it('marks a page on which something broke, which has a row however few came', () => {
    const daily = [
      visits('part', '/news', 20),
      ...Array.from({ length: 9 }, (_, nth) => visits('page', `/news/${nth}`, 9 - nth)),
      visits('part', '/help', 3),
      visits('page', '/help/', 3),
    ]
    const brokenWith = (...paths: readonly string[]) =>
      cameFor(
        daily,
        ferry.today - 3,
        new Map(paths.map((path) => [path, { number: 7, says: 'Lost' }])),
      )?.parts.flatMap((part) =>
        [part, ...part.pages].filter(({ broken }) => broken?.number === 7).map(({ name }) => name),
      )

    expect(brokenWith('/news/1')).toEqual(['1'])
    expect(brokenWith('/news/8', '/help/')).toEqual(['8', 'Help'])
    // Of more than have room the part says that there are others.
    expect(brokenWith('/news/4', '/news/5', '/news/6', '/news/7', '/news/8')).toEqual([
      'News',
      '4',
      '5',
      '6',
      '7',
    ])
    expect(brokenWith()).toEqual([])
  })

  it('says of a page what hurts most of all that broke it', () => {
    const about = { place: 'browser', step: '/news', called: null, harm: null, file: null } as const
    const lost = {
      ...about,
      number: 7,
      sentence: { words: 'news: a line got lost', owner: 'project' as const },
    }
    const odd = { ...about, number: 9, sentence: null }

    expect(
      Broken.by([
        { ...lost, pages: ['/news/1'] },
        { ...odd, pages: ['/news/1', '/news/2'] },
      ]),
    ).toEqual(
      new Map([
        ['/news/1', { number: 7, says: 'A line got lost' }],
        ['/news/2', { number: 9, says: 'Something went wrong' }],
      ]),
    )
  })

  it('is nothing where no page was visited', () => {
    expect(cameFor([ferry.sent])).toBeNull()
  })
})
