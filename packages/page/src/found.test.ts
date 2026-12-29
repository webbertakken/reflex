import { FindPage, PageText } from '@reflex/handover'
import { clock, now, problem } from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { missingIn, readOf } from './read-page.ts'

const files = {
  sentences: '/s',
  mono: '/m',
  script: '/x',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}

const found = {
  lastMessage: now - 2000,
  problems: { all: 9, first: [problem(51)] },
  measurements: { all: 0, first: [] },
  events: {
    all: 1,
    first: [
      { is: 'event', event: ['build', 'end', '<b>'], name: 'build end <b>', count: 1193 },
    ] as const,
  },
}

const htmlOf = (page: FindPage, asked: Record<string, string> = {}) =>
  PageHtml.ofFound(page, { files, zone: 'UTC', asked })

// docs/specs/004-interface-design/parts.md, "Find"
describe('the page of what was found', () => {
  const page = FindPage.of('harbour "end"', [{ project: 'harbour', found }], clock)
  const html = htmlOf(page, { find: 'harbour "end"', zone: 'UTC' })

  it('has every number of its text, and leads to each that was found', () => {
    expect(missingIn(PageText.ofFound(page), html)).toEqual([])
    expect(readOf(html)).toContain('harbour. It happened 1,193 times in the last 30 days.')
    expect(html).toContain('<h3><a href="/harbour">harbour</a></h3>')
    expect(html).toContain('<h3><a href="/harbour/51">')
    expect(html).toContain('<a href="/harbour/happened/build/end/%3Cb%3E">')
    expect(html).toContain('<p class="more">8 more. Another word makes them fewer.</p>')
  })

  it('has a field that holds what was asked, and keeps the time zone', () => {
    expect(html).toContain('value="harbour &quot;end&quot;"')
    expect(html).toContain('<input type="hidden" name="zone" value="UTC" />')
    expect(html).not.toContain('type="hidden" name="find"')
    expect(html).toContain('href="/?find=harbour+%22end%22&amp;zone=UTC&amp;as=text"')
  })

  it('has no part with nothing in it, and names who did not answer', () => {
    const nothing = htmlOf(FindPage.of('x', [{ project: 'tram', found: null }], clock))

    expect(nothing).not.toContain('<h2>')
    expect(nothing).not.toContain('class="more"')
    expect(nothing).toContain('<p class="silent">Tram did not answer, so it may have more.</p>')
  })

  it('is one press away from every page', () => {
    expect(html).toMatch(/<a class="bar" id="to-find" href="\/\?find=" aria-label="Find"/)
  })
})
