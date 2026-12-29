import { LinePage, LinesPage } from '@reflex/handover'
import { lineSeen } from '@reflex/handover/fault'
import { linePageOf, linesPageOf } from '@reflex/handover/lines'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { missingIn, readOf } from './read-page.ts'

const files = { sentences: '/s', mono: '/m', script: '/x', wayIn: '/w', account: '/a', lines: '/l' }
const setting = { files, zone: 'UTC', asked: {} }
const htmlOf = (...of: Parameters<typeof linesPageOf>) =>
  PageHtml.ofLines(linesPageOf(...of), setting)

describe('the page of lines', () => {
  it('has a row for each, which leads to it', () => {
    const html = htmlOf([{ ...lineSeen, line: '<b>no</b> room\nfor\nAda', fieldsAt: null }])

    expect(html).toContain('<title>Lines of harbour · Reflex</title>')
    expect(html).toContain('href="/harbour/logs/500?"')
    expect(html).toContain('&lt;b&gt;no&lt;/b&gt; room')
    expect(readOf(html)).toContain('09:00:00.123 ERR api')
    expect(html).not.toContain('class="again"')
  })

  it('says how often a line came in a row, and how many rows it has', () => {
    const read = readOf(htmlOf([lineSeen, { ...lineSeen, number: 501 }]))

    expect(read).toContain('came × 2')
    expect(read).toContain('+1 row ')
  })

  it('has each day, what was not kept, and that nothing came lately', () => {
    const notKept = [{ day: Date.parse('2026-12-26'), from: 'api', lines: 9 }]
    const before = { ...lineSeen, at: lineSeen.at - 86_400_000, line: 'left' }
    const html = htmlOf([before, lineSeen], { counted: { lastLine: null, notKept } })

    expect(html).toMatch(/<li class="new-day"\s*>25 December/)
    expect(html).toMatch(/<li class="not-kept"\s*>9 lines of api/)
    expect(readOf(html)).toContain('No line came yet.')
  })

  it('leads to older lines, to newer ones and to the errors', () => {
    const html = htmlOf([lineSeen], { olderThan: 500, asked: { olderThan: 900 } })

    expect(html).toContain('<a href="?olderThan=500">Older lines</a>')
    expect(html).toContain('<a href="?newerThan=500">Newer lines</a>')
    expect(html).toMatch(/<a href="\/harbour\/errors\?">Errors/)
    expect(readOf(htmlOf([]))).toContain('No line came from harbour in the last 24 hours.')
  })

  it('says under its columns that they are of all lines, once words are looked for', () => {
    const says = 'The columns and the counts are of all lines, whatever stands in them.'

    expect(readOf(htmlOf([lineSeen], { query: 'words=room' }))).toContain(says)
    expect(readOf(htmlOf([lineSeen]))).not.toContain(says)
  })

  it('names the project of each line where there are more', () => {
    const html = htmlOf([lineSeen], { project: null })

    expect(html).toContain('<title>Lines of all projects · Reflex</title>')
    expect(html).toContain('<b>harbour</b> api')
    expect(html).toContain('href="/_/logs?&amp;as=text"')
  })
})

const lineHtml = (...of: Parameters<typeof linePageOf>) =>
  PageHtml.ofLine(linePageOf(...of), setting)

describe('the page of one line', () => {
  it('has it as what it is, and its numbers in its text', () => {
    const seen = { line: { ...lineSeen, line: 'no room for 3 at quay 7', fieldsAt: null } }
    const html = lineHtml(seen)

    expect(readOf(html)).toContain('26 December, 09:00:00.123')
    expect(html).toContain('>Lines around it</a>')
    expect(html).toContain('class="back" href="/harbour/logs?"')
    const line = html.replace(/^[^]*<h1/, '<main><h1')
    expect(missingIn(LinePage.text(linePageOf(seen)), line)).toEqual([])
  })

  it('leads to its fault, and has the lines around it', () => {
    const fault = { number: 12, words: 'no <num>', state: 'new', problem: null } as const
    const around = { number: 500, lines: [lineSeen, { ...lineSeen, number: 501 }] }
    const html = lineHtml({ fault, around }, '', { around: 'same' })

    expect(html).toMatch(/<a href="\/harbour\/errors\/12\?"\s*>no <i>&lt;num&gt;<\/i>/)
    expect(html).toContain('href="/harbour/logs/501?"')
    expect(html).not.toContain('>Lines around it</a>')
  })
})

describe('the text of the lines', () => {
  it('has their numbers', () => {
    const page = linesPageOf([lineSeen])
    const rows = PageHtml.ofLines(page, setting).replace(/^[^]*<div class="stream">/, '<main>')

    // A person reads the time of their own zone, and one row of a line.
    const missing = missingIn(LinesPage.text(page), rows)
    expect(missing).toEqual([])
  })
})
