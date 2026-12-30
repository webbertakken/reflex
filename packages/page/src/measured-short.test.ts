import { FindPage, FirstPage, HappenedPage, ProjectPage } from '@reflex/handover'
import { course, event } from '@reflex/handover/ferry'
import { answer, clock, now, since } from '@reflex/handover/night'
import { measuring, nights } from '@reflex/handover/rounds'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'

const files = {
  sentences: '/s',
  mono: '/m',
  script: '/x',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}

const tram = measuring([{ values: [...nights(9, 40), 73, 75, 71] }])
const setting = { files, zone: 'UTC', asked: {} }
const { measured } = tram.news(since, now, 4)

const firstPage = () =>
  PageHtml.of(
    FirstPage.of([answer('mona/tram', {}, { measured }), answer('mona/ferry', {})], since, clock),
    setting,
  )

const WAY = 'href="/mona/tram/measured"'

// docs/specs/015-measurements/measurements.md, "What leads there"
describe('the way to what is measured', () => {
  it('is why a project is over its budgets on the first page, whose lane leads on to it', () => {
    const html = firstPage()

    expect(html).toMatch(/One of one measurement <[^>]*>is over budget<\/[^>]*>\./)
    expect(html).toContain('<a href="/mona/tram">')
  })

  it('is on the page of a project, at the end of what happens there, and in find', () => {
    const there = tram.happenedThere(now)
    const events = [event(['page', 'open'], course(9))]
    const project = ProjectPage.of('mona/tram', tram.project(now, 4), there, clock)
    const found = FindPage.of(
      { words: 'stop', kind: null, project: null },
      [{ project: 'mona/tram', found: tram.find(['stop'], now, 8) }],
      clock,
    )

    expect(PageHtml.ofProject(project, setting)).toContain(
      `<a ${WAY}>All that is measured here</a>`,
    )
    for (const daily of [[], events]) {
      const happened = HappenedPage.of('mona/tram', { ...there, daily, began: 1 }, 7, clock)
      expect(PageHtml.ofHappened(happened, setting)).toContain(WAY)
    }
    expect(PageHtml.ofFound(found, setting)).toContain(
      '<a href="/mona/tram/measured/moving-a-stop-city-map-whole">Moving a <mark>stop</mark>, City map, whole</a>',
    )
  })
})
