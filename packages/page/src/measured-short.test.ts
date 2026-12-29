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

const firstPage = (used?: null) =>
  PageHtml.of(
    FirstPage.of(
      [
        answer('mona/tram', {}, { measured, ...(used === null && { used }) }),
        answer('mona/ferry', {}, used === null ? { used } : {}),
      ],
      since,
      clock,
    ),
    setting,
  )

const WAY = 'href="/mona/tram/measured"'

// docs/specs/015-measurements/measurements.md, "What leads there"
describe('the way to what is measured', () => {
  it('is on the first page, in its sentence and beside who uses it', () => {
    for (const html of [firstPage(), firstPage(null)]) {
      expect(html).toContain('<th scope="col">Measured</th>')
      expect(html).toContain(`<a ${WAY}>1 of 1 over</a>`)
      expect(html.split(WAY)).toHaveLength(3)
      expect(html).not.toContain('/mona/ferry/measured')
    }
  })

  it('is on the page of a project, at the end of what happens there, and in find', () => {
    const there = tram.happenedThere(now)
    const events = [event(['page', 'open'], course(9))]
    const project = ProjectPage.of('mona/tram', tram.project(now, 4), there, clock)
    const found = FindPage.of(
      'stop',
      [{ project: 'mona/tram', found: tram.find(['stop'], now, 8) }],
      clock,
    )

    expect(PageHtml.ofProject(project, setting)).toContain(
      `<a ${WAY}>All that is measured here</a>`,
    )
    for (const daily of [[], events]) {
      const happened = HappenedPage.of('mona/tram', { ...there, daily, since: 1 }, 7, now)
      expect(PageHtml.ofHappened(happened, setting)).toContain(WAY)
    }
    expect(PageHtml.ofFound(found, setting)).toContain(
      '<a href="/mona/tram/measured/moving-a-stop-city-map-whole">Moving a stop, City map, whole</a>',
    )
  })
})
