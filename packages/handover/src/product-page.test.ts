import type { ProductWhole, UsedIn } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { clock, now } from './night.ts'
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

const pageOf = (used: Partial<ProductWhole['used']> = {}, about: Partial<ProductWhole> = {}) =>
  ProductPage.of(
    'tram',
    {
      users: 'visitors',
      lastMessage: now - 2000,
      used: { months: [], weeks: [], days: [], ...used },
      ...about,
    },
    clock,
  )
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

| Time | Visitors | New | Came back | Three months in a row |
| --- | --- | --- | --- | --- |
| November, 2026-11 | 1,000 | 400 | 50 % | 200 |
| October, 2026-10 | 900 | 400 | not known | not known |

## By the week

| Time | Visitors | New | Came back |
| --- | --- | --- | --- |
| Week of 23 November, 2026-W48 | 90 | 30 | 61 % |

## By the day

| Time | Visitors | New | Came back |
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
    expect(page.tables).toMatchObject([{ heads: ['Visits'], rows: [{ counts: [{}] }, {}] }])
    expect(page.tables[0]?.rows[0]?.counts).toHaveLength(1)
  })

  it('says that nothing came yet', () => {
    const page = pageOf({}, { lastMessage: null })

    expect(PageText.ofProduct(page)).toBe(
      '# No whole month yet.\n\n- product: tram\n- No message came yet.\n',
    )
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
