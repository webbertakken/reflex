import { FirstPage, PageText, ProjectPage } from '@reflex/handover'
import { clock, nothingThere, now, quiet, since, wholeOf } from '@reflex/handover/night'
import type { LeftOutLately } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'

const files = {
  sentences: '/s',
  mono: '/m',
  script: '/x',
  wayIn: '/w',
  account: '/c',
  lines: '/l',
}
const setting = { files, zone: 'UTC', asked: { zone: 'UTC' } }

const alike = {
  kind: 'event',
  beside: ['page'],
  count: 40,
  last: now,
  place: 'browser',
  version: 'c0ffee1',
} as const
const leftOut: LeftOutLately = { all: 40, days: 7, last: now, alike: [alike] }

const pageWith = (its: LeftOutLately | null) =>
  ProjectPage.of('tram', wholeOf({ ...quiet, leftOut: its }), nothingThere, clock)

// docs/specs/004-interface-design/parts.md, "Left out"
describe('what was left out', () => {
  it('stands under the switch on the page of its project, and nowhere without any', () => {
    const html = PageHtml.ofProject(pageWith(leftOut), setting)

    expect(html).toContain('id="left-out"')
    expect(html).toContain('An event of page whose second word is on no list')
    expect(PageHtml.ofProject(pageWith(null), setting)).not.toContain('id="left-out"')
  })

  it('says how many kinds more there are than it shows', () => {
    const all = Array.from({ length: 10 }, (_, nth) => ({ ...alike, beside: [`c${nth}`] }))

    expect(PageHtml.ofProject(pageWith({ ...leftOut, alike: all }), setting)).toContain(
      'And 2 more.',
    )
  })

  it('stands in the text of that page, for an agent', () => {
    expect(PageText.ofProject(pageWith(leftOut))).toContain(
      '## Left out\n\n40 things were left out in 7 days',
    )
    expect(PageText.ofProject(pageWith(null))).not.toContain('Left out')
  })

  it('is a line on the first page that leads there', () => {
    const page = FirstPage.of([{ project: 'tram', news: { ...quiet, leftOut } }], since, clock)

    expect(PageHtml.of(page, setting)).toContain('<a href="/tram#left-out">')
    expect(PageText.of(page)).toContain('40 things were left out at tram in 7 days')
  })
})
