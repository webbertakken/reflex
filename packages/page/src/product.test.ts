import { FirstPage, PageText, ProductPage } from '@reflex/handover'
import { clock, now, since, tram } from '@reflex/handover/night'
import type { ProductWhole } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { missingIn, readOf } from './read-page.ts'

const files = { sentences: '/s', mono: '/m', script: '/x' }

const november = 2026 * 12 + 10

const months = [1000, 900, 800].map((by, nth) => ({
  period: { month: november - nth },
  by,
  fresh: 400,
  cameBack: [0.5, 0.05][nth] ?? null,
  threeMonths: nth === 0 ? 200 : null,
}))

const pageWith = (used: Partial<ProductWhole['used']>, users: ProductWhole['users'] = 'visitors') =>
  ProductPage.of(
    'tram',
    { users, lastMessage: now - 2000, used: { months: [], weeks: [], days: [], ...used } },
    clock,
  )

const htmlOf = (page: ProductPage) => PageHtml.ofProduct(page, { files, asked: { zone: 'UTC' } })

const columnsOf = (html: string, kind: string) =>
  [
    ...html.matchAll(
      new RegExp(
        `<rect class="${kind}" x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)"`,
        'g',
      ),
    ),
  ].map(([, x, y, width, height]) => [x, y, width, height].join(' '))

// pages.md, "The page of a product"
describe('the page of a product', () => {
  const days = [{ period: { day: 20_787 }, by: 9, fresh: 3, cameBack: 0.7, threeMonths: null }]

  it('has every number of its text, and each leads to its own address', () => {
    const page = pageWith({ months, days })
    const html = htmlOf(page)

    expect(missingIn(PageText.ofProduct(page), html)).toEqual([])
    expect(readOf(html)).toContain('tram. The last message came 2 seconds ago.')
    expect(html).toContain('<h2 id="by-the-month">By the month</h2>')
    expect(html).toContain('<a class="fact" href="/tram/2026-11/three-months">200</a>')
    expect(html).toContain('<a class="fact" href="/tram/2026-11-30/came-back">70 %</a>')
    expect(html).toContain('href="/tram?zone=UTC&amp;as=text"')
    expect(html).toContain(
      '<title>50 % of the visitors of October came back in November. tram. Reflex',
    )
  })

  it('draws a column for each month, and a band for those who came again', () => {
    const html = htmlOf(pageWith({ months }))

    // The highest is 186 px high, and stands on a foot at 208.
    expect(columnsOf(html, 'new')).toEqual([
      '0.00% 59.2 30 148.8',
      '50.00% 40.6 30 167.4',
      '100.00% 22.0 30 186.0',
    ])
    expect(columnsOf(html, 'before').at(-1)).toBe('100.00% 96.4 30 111.6')
    expect(columnsOf(html, 'row')).toEqual(['100.00% 170.8 30 37.2'])
    expect(columnsOf(html, 'again')).toEqual(['0.00% 200.6 50.00% 7.4', '50.00% 124.3 50.00% 83.7'])
    expect(html).toMatch(/y="171.2" text-anchor="middle"[^>]*>50 %/)
    // Words that have no room in a band stand over it.
    expect(html).toMatch(/x="25.00%" y="193.6" text-anchor="middle"[^>]*>5 %/)
    expect(html).toContain(
      'role="img" aria-label="In September 800 visitors came, 400 of them new. In October',
    )
  })

  it('says of what the columns are made, but not when they are of one piece', () => {
    const legendOf = (page: ProductPage) =>
      readOf(/<figcaption>[^]*<\/figcaption>/.exec(htmlOf(page))?.[0] ?? '').trim()
    const alone = months.map((one) => ({ ...one, fresh: null, cameBack: null, threeMonths: null }))
    const unknown = [...months.slice(0, 2), ...alone.slice(2)]

    expect(legendOf(pageWith({ months }))).toBe('third month in a row came before new')
    expect(legendOf(pageWith({ months: unknown }))).toBe(
      'third month in a row came before new all who came',
    )
    expect(htmlOf(pageWith({ months: alone }, 'visits'))).toContain('class="months"')
    expect(legendOf(pageWith({ months: alone }, 'visits'))).toBe('')
  })

  it('has no chart without months to compare, and none that breaks when nobody came', () => {
    const nobody = months.map((one) => ({
      ...one,
      by: 0,
      fresh: 0,
      cameBack: null,
      threeMonths: 0,
    }))

    expect(htmlOf(pageWith({}))).not.toContain('class="months"')
    expect(htmlOf(pageWith({ months: nobody }))).not.toMatch(/NaN|Infinity/)
  })

  it('is one press away from who uses it', () => {
    const page = PageHtml.of(FirstPage.of([tram], since, clock), { files, asked: {} })

    expect(page).toContain('<th scope="row"><a href="/tram">tram</a></th>')
  })
})
