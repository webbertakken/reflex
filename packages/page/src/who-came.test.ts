import { HappenedPage } from '@reflex/handover'
import { clock, course, sent, thereWith } from '@reflex/handover/ferry'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { readOf } from './read-page.ts'

const files = {
  sentences: '/s',
  mono: '/m',
  script: '/x',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}
const setting = { files, zone: 'UTC', asked: {} }

/** The day of a site to which so many came on each of the last days, and thirty on all before. */
const dayOf = (...last: readonly number[]): string => {
  const people = { counts: 'visits' as const, course: course(30, ...last) }
  const there = thereWith({ daily: [sent], people })
  return readOf(PageHtml.ofHappened(HappenedPage.of('mona/ferry', there, 1, clock), setting))
}

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('the first sentence of a site', () => {
  it('says above it whether more or fewer people came than usual', () => {
    expect(dayOf(30, 0, 300)).toMatch(/Got better 300 visits in 24 hours, 20 times as many/)
    expect(dayOf(300, 300, 0)).toMatch(/Got worse 150 visits in 24 hours, 50 % fewer/)
    expect(dayOf(30, 30, 30)).not.toMatch(/Got (?:better|worse) \d+ visits/)
  })
})
