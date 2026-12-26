import type { News, ProductWhole, UsedIn } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { answer, clock, problem, wholeOf } from './night.ts'
import { PageText } from './page-text.ts'
import { ProductPage } from './product-page.ts'
import { Wording } from './wording.ts'

const november = 2026 * 12 + 10

const month = (nth: number, used: Partial<UsedIn> = {}): UsedIn => ({
  period: { month: november - nth },
  by: 1000 - 100 * nth,
  fresh: 400,
  cameBack: 0.5,
  threeMonths: 200,
  ...used,
})

const pageOf = (used: Partial<ProductWhole['usedOverTime']> = {}, news: Partial<News> = {}) =>
  ProductPage.of('tram', wholeOf({ users: 'visitors', ...news }, used), clock)
const saysOf = (page: ProductPage) => Wording.text(page.says)

// docs/specs/004-interface-design/pages.md, "The page of a product"
describe('the page of a product', () => {
  it('tells an agent who used it by the month, the week and the day', () => {
    const page = pageOf({
      months: [month(0), month(1, { cameBack: null, threeMonths: null })],
      weeks: [{ period: { week: 2969 }, by: 90, fresh: 30, cameBack: 0.61, threeMonths: null }],
      days: [{ period: { day: 20_787 }, by: 9, fresh: 3, cameBack: null, threeMonths: null }],
    })

    expect(PageText.ofProduct(page)).toBe(`# 50 % of the visitors of October came back in November.

- product: tram
- The last message came 2 seconds ago.

## By the month

|  | Visitors | New | Came back | Three months in a row |
| --- | --- | --- | --- | --- |
| November, 2026-11 | 1,000 | 400 | 50 % | 200 |
| October, 2026-10 | 900 | 400 | not known | not known |

## By the week

|  | Visitors | New | Came back |
| --- | --- | --- | --- |
| Week of 23 November, 2026-W48 | 90 | 30 | 61 % |

## By the day

|  | Visitors | New | Came back |
| --- | --- | --- | --- |
| 30 November, 2026-11-30 | 9 | 3 | not known |
`)
  })

  it('says what it can of the last whole month', () => {
    const [first, projects] = [month(0, { cameBack: null }), { users: 'projects' } as const]

    expect(saysOf(pageOf())).toBe('No whole month yet.')
    expect(saysOf(pageOf({ months: [first] }))).toBe('1,000 visitors came in November.')
    expect(saysOf(pageOf({ months: [first] }, projects))).toBe(
      'About 1,000 projects came in November.',
    )
    expect(saysOf(pageOf({ months: [month(0, { by: 0 }), month(1)] }))).toBe(
      'No visitor came in November.',
    )
    expect(saysOf(pageOf({ months: [month(0), month(1)] }, projects))).toBe(
      '50 % of the projects of October came back in November.',
    )
  })

  it('says of visits how many there were, and no more', () => {
    const nothing = { fresh: null, cameBack: null, threeMonths: null }
    const page = pageOf({ months: [month(0, nothing), month(1, nothing)] }, { users: 'visits' })

    expect(saysOf(page)).toBe('1,000 visits came in November.')
    expect(page.tables).toMatchObject([
      { heads: [{ name: 'Visits' }], rows: [{ counts: [{}] }, {}] },
    ])
    expect(page.tables[0]?.rows[0]?.counts).toHaveLength(1)
  })

  it('says that nothing came yet', () => {
    const page = pageOf({}, { lastMessage: null })

    expect(PageText.ofProduct(page)).toBe(
      '# No whole month yet.\n\n- product: tram\n- No message came yet.\n',
    )
  })
})

const many = (first: number) => ({
  all: 20,
  first: Array.from({ length: 12 }, (_, nth) => problem(first + nth)),
})

describe('the problems on the page of a product', () => {
  const its = { words: 'not your file: [file]', owner: 'user' } as const
  const { news } = answer('tram', { back: [problem(41)], waiting: [problem(7)], new: [problem(9)] })
  const counted = [problem(3, { sentence: its, errors: 1 }), problem(5, { onlyCounted: true })]
  const page = ProductPage.of('tram', wholeOf(news ?? {}, {}, counted), clock)

  it('stand in the parts of the first page, and what is only counted after them', () => {
    expect(
      page.parts.map(({ name, things }) => [name, ...things.map(({ number }) => number)]),
    ).toEqual([
      ['Decide', 9],
      ['Check', 41],
      ['Look', 7],
      ['Only counted', 3, 5],
    ])
  })

  it('are in its text, with how many of them need a person', () => {
    const text = PageText.ofProduct(page)

    expect(text).toContain('- The last message came 2 seconds ago.\n- Two things need you.\n')
    expect(text).toContain('## Decide\n\n- tram/9: Downloads run out of disk while they unpack.\n')
    expect(text).toContain(`## Only counted

- tram/3, only counted: not your file: [file]
  - stands: 1 error since 03:12, from 1.0.4. It is an error of its user.
- tram/5, only counted: Downloads run out of disk while they unpack.
  - stands: 188 errors since 03:12, all from 1.0.4. Somebody chose to only count it.
`)
  })

  it('are more than on the first page, and what has no room is counted without a name', () => {
    const { problems } = wholeOf({}).news
    const crowd = {
      ...wholeOf({ problems: { ...problems, new: many(1), back: many(21), waiting: many(41) } }),
      onlyCounted: many(61),
    }
    const { needs, parts } = ProductPage.of('tram', crowd, clock)

    expect(Wording.text(needs ?? [])).toBe('40 things need you.')
    expect(parts.map(({ things, more }) => [things.length, Wording.text(more ?? [])])).toEqual([
      [12, '8 more need you.'],
      [6, '14 more need you.'],
      [12, '8 more go on without you.'],
      [12, '8 more are only counted.'],
    ])
  })

  it('say nothing when there are none', () => {
    const { needs, parts } = pageOf()

    expect([needs, parts]).toEqual([null, []])
  })
})

describe('what happened, on the page of a product', () => {
  const whole = {
    ...wholeOf({ users: 'projects' }, { months: [month(0)] }),
    ways: {
      month: november,
      ways: [
        { way: null, projects: 1203.6, before: 960.4, folders: 2020 },
        { way: 'terminal', projects: 400, before: null, folders: 12 },
      ],
    },
    events: {
      periods: [{ month: november }, { month: november - 1 }],
      all: 5,
      first: [
        { event: ['build', 'start'], counts: [1200, 900] },
        { event: ['build', 'end', 'badly'], counts: [30, 0] },
      ],
    },
    parts: {
      periods: [{ month: november }, { month: november - 1 }],
      all: 1,
      first: [{ event: ['visit', 'part', '/news'], counts: [70, 60] }],
    },
    pages: {
      periods: [{ month: november }, { month: november - 1 }],
      all: 2,
      first: [{ event: ['visit', 'page', '/news/storm'], counts: [50, 0] }],
    },
  } as const satisfies ProductWhole
  const page = ProductPage.of('harbour', whole, clock)

  it('is told to an agent beside the projects of each way in', () => {
    expect(PageText.ofProduct(page)).toContain(`## Projects by way in

|  | November, 2026-11 | October, 2026-10 | Folders, 2026-11 |
| --- | --- | --- | --- |
| All together | about 1,204 | about 960 | about 2,020 |
| terminal | about 400 | not known | about 12 |

## Visits by part of the site

|  | November, 2026-11 | October, 2026-10 |
| --- | --- | --- |
| /news | 70 | 60 |

## Visits by page

|  | November, 2026-11 | October, 2026-10 |
| --- | --- | --- |
| /news/storm | 50 | 0 |

1 other page had fewer visits.

## What happened

|  | November, 2026-11 | October, 2026-10 |
| --- | --- | --- |
| build start | 1,200 | 900 |
| build end badly | 30 | 0 |

3 other events happened less often.
`)
  })

  it('leads from each number to its own fact', () => {
    const at = page.tables
      .slice(1)
      .flatMap(({ rows }) =>
        rows.flatMap(({ counts }) =>
          counts.flatMap(([count]) => (count?.is === 'fact' ? [count.at] : [])),
        ),
      )

    expect(at).toEqual(
      [
        ['used', 'used', 'folders'],
        ['used/terminal', 'folders/terminal'],
        ['happened/visit/part/%2Fnews', 'happened/visit/part/%2Fnews'],
        ['happened/visit/page/%2Fnews%2Fstorm', 'happened/visit/page/%2Fnews%2Fstorm'],
        ['happened/build/start', 'happened/build/start'],
        ['happened/build/end/badly', 'happened/build/end/badly'],
      ].flat(),
    )
  })

  it('says of one other event that it is one, and nothing where nothing happened', () => {
    const [first] = whole.events.first
    const moreOf = (events: ProductWhole['events']) =>
      ProductPage.of('harbour', { ...whole, events }, clock)
        .tables.filter(({ name }) => name === 'What happened')
        .map(({ more }) => more && Wording.text(more))

    expect(moreOf({ ...whole.events, all: 3 })).toEqual(['1 other event happened less often.'])
    expect(moreOf({ ...whole.events, all: 1, first: [first] })).toEqual([null])
    expect(moreOf({ ...whole.events, all: 0, first: [] })).toEqual([])
  })
})

// docs/specs/004-interface-design/parts.md, "The months"
describe('the months of a product', () => {
  it('stand beside each other, the last four of them and the oldest first', () => {
    const { chart } = pageOf({ months: [0, 1, 2, 3, 4].map((nth) => month(nth)) })

    expect(chart.map(({ name }) => name)).toEqual(['August', 'September', 'October', 'November'])
    expect(chart[3]).toMatchObject({
      by: 1000,
      count: '1,000',
      isApart: true,
      before: 600,
      inARow: 200,
      again: { count: 450, share: '50 %' },
    })
    // Nothing leads to the first of them, though there was one before it.
    expect(chart[0]?.again).toBeNull()
  })

  it('are no chart until there are two, and draw no way back that nobody knows', () => {
    const lengths = [1, 2].map(
      (length) => pageOf({ months: [month(0), month(1)].slice(0, length) }).chart.length,
    )
    const { chart } = pageOf({ months: [month(0, { cameBack: null }), month(1)] })

    expect(lengths).toEqual([0, 2])
    expect(chart[1]?.again).toBeNull()
  })

  it('are read aloud in a sentence each', () => {
    const alone = { fresh: null, cameBack: null, threeMonths: null }
    const { chart } = pageOf(
      { months: [month(0), month(1, { threeMonths: null }), month(2, alone)] },
      { users: 'projects' },
    )

    expect(chart.map(({ says }) => Wording.text(says))).toEqual([
      'In September about 800 projects came.',
      'In October about 900 projects came, about 400 of them new.',
      'In November about 1,000 projects came, about 400 of them new and about 200 for the third month in a row.',
    ])
    expect(chart[0]).toMatchObject({ isApart: false, before: 0, inARow: 0 })
    expect(chart[1]?.again).toEqual({ count: 400, share: '50 %' })
  })

  it('are no chart while there is but one', () => {
    expect(pageOf({ months: [month(0)] }).chart).toEqual([])
  })
})
