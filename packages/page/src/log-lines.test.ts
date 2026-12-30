import { LinePage, LinesPage } from '@reflex/handover'
import { lineSeen } from '@reflex/handover/fault'
import { linePageOf, linesPageOf, now } from '@reflex/handover/lines'
import type { Level } from '@reflex/lines'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { missingIn, readOf } from './read-page.ts'

const files = { sentences: '/s', mono: '/m', script: '/x', wayIn: '/w', account: '/a', lines: '/l' }
const setting = { files, zone: 'UTC', asked: {} }
const htmlOf = (...of: Parameters<typeof linesPageOf>) =>
  PageHtml.ofLines(linesPageOf(...of), setting)

const rowOf = (level: Level) => htmlOf([{ ...lineSeen, level }]).replace(/^[^]*<ol>/, '')

describe('the page of lines', () => {
  it('has a row for each, which leads to it', () => {
    const html = htmlOf([{ ...lineSeen, line: '<b>no</b> room\nfor\nAda', fieldsAt: null }])

    expect(html).toContain('<title>Lines of harbour · Reflex</title>')
    expect(html).toContain('href="/harbour/logs/500?"')
    expect(html).toContain('&lt;b&gt;no&lt;/b&gt; room')
    expect(readOf(html)).toContain('09:00:00.123 api Error &lt;b')
    expect(html).not.toContain('class="again"')
  })

  it('says how often a line came in a row, and how many rows it has', () => {
    const read = readOf(htmlOf([lineSeen, { ...lineSeen, number: 501 }]))

    expect(read).toContain('came 2×')
    expect(read).toContain('+1 row ')
  })

  it('has each day, what was not kept, and that nothing came lately', () => {
    const notKept = [{ day: Date.parse('2026-12-26'), from: 'api', lines: 9 }]
    const before = { ...lineSeen, at: lineSeen.at - 86_400_000, line: 'left' }
    const html = htmlOf([before, lineSeen], { counted: { lastLine: null, notKept } })

    expect(html).toMatch(/<li class="new-day"\s*>25 December/)
    expect(html).toMatch(/<li class="not-kept"\s*>9 lines of api/)
    expect(readOf(html)).toMatch(
      /No line came yet\. .* Paste this to your agent .* where it is called harbour\./,
    )
    expect(htmlOf([lineSeen])).not.toContain('Paste this')
  })

  it('leads to older lines, to newer ones and to the errors', () => {
    const html = htmlOf([lineSeen], { olderThan: 500, asked: { olderThan: 900 } })

    expect(html).toContain('<a href="?olderThan=500">Older lines</a>')
    expect(html).toContain('<a href="?newerThan=500">Newer lines</a>')
    expect(html).toMatch(/<a href="\/harbour\/errors\?">Errors/)
    expect(htmlOf([])).toContain('<a href="?within=7d">Look in the last 7 days</a>')
  })

  it('says first whether lines still come, and marks a source that went silent', () => {
    const lasting = [{ name: 'harbour-jobs', last: now - 5 * 3_600_000, longest: 3_600_000 }]
    const read = readOf(htmlOf([lineSeen], { still: { lasting } }))

    expect(read).toMatch(/^\s*jobs went silent\. Its last line came 5 hours ago, at \d\d:\d\d\./)
    expect(read).toContain('jobs 0 silent for 5 hours')
  })

  it('has a shape and a word for what is grave, and nothing for info', () => {
    const [sign, word] = ['<svg class="sign', 'class="grave"']

    expect(rowOf('warn')).toContain(sign)
    expect(rowOf('warn')).toMatch(/class="grave"\s*>Warning</)
    expect(rowOf('debug')).not.toContain(sign)
    expect(rowOf('debug')).toMatch(/class="grave"\s*>Debug</)
    expect(rowOf('info')).not.toContain(word)
  })

  it('leads past those that wrote nearly all of it', () => {
    const sources = ['api', 'web', 'jobs', 'gate'].map((name, nth) => ({
      name,
      isLasting: true,
      came: nth === 0 ? 97 : 1,
    }))
    const html = htmlOf([lineSeen], { counted: { sources }, asked: { most: 1 } })

    expect(readOf(html)).toContain(
      'The newest 1 line goes back 1 second. api wrote 97 of every 100',
    )
    expect(html).toContain('<a href="?not-from=api">Without them</a>')
    expect(readOf(htmlOf([lineSeen], { asked: { most: 1 } }))).not.toContain('Without them')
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

const belowOf = (line: string): string =>
  /<div class="said-there">([^]*?)<\/div>/.exec(
    lineHtml({ line: { ...lineSeen, line, fieldsAt: null } }),
  )?.[1] ?? ''

describe('the page of one line', () => {
  it('says once what it says, and has its numbers in its text', () => {
    const seen = { line: { ...lineSeen, line: 'no room for 3 at quay 7', fieldsAt: null } }
    const html = lineHtml(seen)
    const read = readOf(html)

    expect(html).toMatch(/<h1\s*>no room for 3 at quay 7<\/h1/)
    expect(read).toContain('Error from api')
    expect(read).toContain('on 26 December at 09:00:00.123.')
    expect(html).toContain('class="back" href="/harbour/logs?"')
    expect(html).not.toContain('class="said-there"')
    expect(html).toMatch(
      /As it was written<\/summary>\s*<pre tabindex="0"\s*>no room for 3 at quay 7</,
    )
    const line = html.replace(/^[^]*<h1/, '<main><h1')
    expect(missingIn(LinePage.text(linePageOf(seen)), line)).toEqual([])
  })

  it('has the rows below what it says, each as what it is', () => {
    expect(belowOf('no room\nfor Ada\nat quay 7')).toMatch(/^\s*<pre\s*>for Ada\nat quay 7<\/pre/)
    expect(belowOf('no room\n  at moor (src/berths.ts:41:7)')).toContain('berths.ts:41')
    expect(belowOf('  at moor (src/berths.ts:41:7)')).toContain('berths.ts:41')
    const crash = belowOf('Bun v1.3.13 (bf2e2cec) Linux x64\nCPU: avx\npanic: no memory')
    expect(crash).toContain('Bun 1.3.13 on Linux x64')
    expect(crash).not.toContain('panic')
  })

  it('leads to its fault, and has the lines around it', () => {
    const fault = {
      number: 12,
      words: 'no <num>',
      state: 'new',
      problem: null,
      looked: null,
      all: 3,
    } as const
    const day = 86_400_000
    const before = { ...lineSeen, number: 499, at: lineSeen.at - day }
    const around = { number: 500, lines: [before, lineSeen] }
    const html = lineHtml({ fault, around })

    expect(html).toMatch(
      /<a href="\/harbour\/errors\/12\?"\s*>See this error, and what to do with it<\/a/,
    )
    expect(html).toContain('href="/harbour/logs/499?"')
    expect(readOf(html)).toContain('Before and after it, from the same source Show every source')
    expect(html).toMatch(/<li class="new-day"\s*>25 December/)
    expect(html).not.toContain('class="source"')
    expect(html).not.toContain('>Close</a>')
  })

  it('names the source of each line around it once those of every source are there', () => {
    const html = lineHtml({}, '', { around: 'every' })

    expect(readOf(html)).toContain('from every source Show only the same source')
    expect(html).toMatch(/<span class="source"\s*>api</)
  })

  it('has long words in smaller letters, and calls a line without a grave level a line', () => {
    const line = {
      ...lineSeen,
      line: 'no room '.repeat(16),
      fieldsAt: null,
      level: 'info',
    } as const

    expect(lineHtml({ line })).toMatch(/one-fault info long"/)
    expect(readOf(lineHtml({ line }))).toContain('Line from api')
    expect(lineHtml()).not.toMatch(/ long"/)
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
