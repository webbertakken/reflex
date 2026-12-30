import { Clock, ErrorsPage, LinesTime, type FaultsLookedFor } from '@reflex/handover'
import { problem } from '@reflex/handover/night'
import type { FaultShown, LinesCounted, SourceCounted } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { missingIn, readOf } from './read-page.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const files = { sentences: '/s', mono: '/m', script: '/x', wayIn: '/w', account: '/a', lines: '/l' }
const nothing: FaultsLookedFor = {
  within: null,
  since: null,
  until: null,
  levels: [],
  from: [],
  notFrom: [],
  words: null,
  order: 'last',
  withAll: false,
}
const none = { debug: 0, info: 0, warn: 0, error: 0 }
const fault: FaultShown = {
  number: 7,
  problem: null,
  looked: null,
  words: 'no <b>room</b> for <num>',
  row: 'no room for 3',
  arose: 'berths.ts:4 in moor',
  level: 'error',
  state: 'came back',
  first: now - 7_200_000,
  last: now,
  all: 9,
  times: 3,
  course: Array.from({ length: 24 }, (_, nth) => nth % 3),
  sources: [{ name: 'api', came: 3 }],
  levels: { ...none, error: 3 },
}

const pageOf = (
  asked: Partial<FaultsLookedFor> = {},
  query = '',
  sources: readonly SourceCounted[] = [{ name: 'api', isLasting: true, came: 3 }],
  faults: readonly FaultShown[] = [fault, { ...fault, number: 8, level: 'warn', state: 'ongoing' }],
  many = faults.length,
  project: string | null = 'harbour',
) => {
  const all = { ...nothing, ...asked }
  const strip = [
    { ...none, error: 2, warn: 1, info: 90 },
    ...Array.from({ length: 95 }, () => none),
  ]
  const counted: LinesCounted = {
    strip,
    levels: { ...none, error: 2, warn: 1 },
    sources,
    notKept: [],
    open: 2,
    lastLine: now,
    oldestDay: null,
  }
  const words = [...new URLSearchParams(query)] as const
  const time = LinesTime.of(all, now)
  const clock = Clock.at(now, 'UTC')
  const projects = [
    { name: 'harbour', open: 2 },
    ...(project === null ? [{ name: 'tram', open: null }] : []),
  ]
  return ErrorsPage.of(
    { project, projects, list: 'errors', asked: all, time, query: words, clock },
    {
      counted: [
        { project: 'harbour', counted },
        ...(project === null ? [{ project: 'tram', counted: null }] : []),
      ],
      found: [
        {
          project: 'harbour',
          found: { faults, many, errors: faults.filter(({ level }) => level === 'error').length },
        },
      ],
    },
  )
}
const htmlOf = (...of: Parameters<typeof pageOf>) =>
  PageHtml.ofErrors(pageOf(...of), { files, zone: 'UTC', asked: {} })

describe('the page of errors', () => {
  it('has no word of a line as a tag, and marks its blanks', () => {
    const html = htmlOf()

    expect(html).toContain('no &lt;b&gt;room&lt;/b&gt; for <i>&lt;num&gt;</i>')
    expect(html).not.toContain('<b>room')
  })

  it('says how grave each is and how it stands, unless that is as usual', () => {
    const read = readOf(htmlOf())

    expect(read).toMatch(/ error Came back\s+no/)
    expect(read).toMatch(/ warn\s+no/)
  })

  it('has the errors and the warnings each under a heading, and what wrote one for a narrow screen', () => {
    const html = htmlOf()
    expect(
      [...html.matchAll(/<h2 id="(\w+)">([^<]+)</g)].map(([, id, says]) => [id, says]),
    ).toEqual([
      ['errors', 'One error'],
      ['warns', 'One warning'],
    ])
    expect(readOf(html)).toContain('berths.ts:4 in moor · api')
    const own = htmlOf({}, '', [], [{ ...fault, arose: 'api' }])
    expect(own).toMatch(/<p class="arose by">\s*<span class="by"\s*>api</)
  })

  it('has the number of a problem, and leads there', () => {
    const html = htmlOf({}, '', [], [{ ...fault, problem: problem(51) }])

    expect(html).toMatch(
      /<b class="flag yours-to">Repair it\?<\/b>\s*<b class="number">problem 51<\/b>/,
    )
    expect(html).toContain('href="/harbour/51"')
  })

  it('has the numbers of its rows in its text', () => {
    const rows = htmlOf().replace(/^[^]*<ol>/, '<main>')

    expect(missingIn(ErrorsPage.text(pageOf()), rows)).toEqual([])
  })

  it('shows the errors of a column over its warnings, and what they are', () => {
    const [column = ''] = /<svg\s+class="strip"[^]*?<\/a\s*>/.exec(htmlOf()) ?? []

    expect(column).toContain('<title>10:15: 2 errors, 1 warning, 90 others</title>')
    expect(column).toContain('class="warn" x="0.14" y="26.7" width=".72" height="13.3"')
    expect(column).toContain('class="error"')
  })

  it('reads out the columns in which something went wrong, for whoever cannot see them', () => {
    expect(htmlOf()).toMatch(
      /<ul class="vh" aria-label="When errors and warnings came">\s*<li>10:15: 2 errors, 1 warning, 90 others<\/li>/,
    )
  })

  it('folds the sources that pass, unless one of them was chosen', () => {
    const sources = [
      { name: 'api', isLasting: true, came: 3 },
      { name: 'test-1', isLasting: false, came: 3 },
    ]

    expect(htmlOf({}, '', sources)).toMatch(/<details\s*>\s*<summary>1 that comes and goes/)
    expect(htmlOf({ from: ['test-1'] }, 'from=test-1', sources)).toMatch(/<details open\s*>/)
    expect(htmlOf()).not.toContain('<details')
  })

  it('says what is not shown, and keeps what was chosen when somebody looks for words', () => {
    const many = Array.from({ length: 51 }, (_, nth) => ({
      name: `s${nth}`,
      isLasting: false,
      came: 1,
    }))
    const html = htmlOf({ withAll: true }, 'all=yes&from=api', many, [fault], 3)

    expect(html).toContain('1 quieter source not listed')
    expect(html).toContain('2 more faults')
    expect(html).toContain('<input type="hidden" name="from" value="api" />')
    expect(html).toContain('source: api<i>×</i>')
    expect(html).toContain('Leave out </span>Resolved and ignored')
  })

  it('says when each quarter of its strip begins, by the clock or by the day', () => {
    expect(htmlOf()).toMatch(/<p class="edges " /)
    expect(htmlOf({ within: '7d' })).toMatch(/<p class="edges of-days" /)
  })

  it('says so when nothing went wrong, and has no empty list of sources', () => {
    const html = htmlOf({}, '', [], [])

    expect(readOf(html).match(/Nothing failed/g)).toHaveLength(1)
    expect(html).toContain('<a href="?within=7d">Look in the last 7 days</a>')
    expect(html).not.toContain('<h2>Sources')
  })

  it('leads to each project from that of all, and names the project of a fault', () => {
    const html = htmlOf({}, 'within=7d', [], undefined, undefined, null)
    const read = readOf(html)

    expect(html).toContain('<title>Errors in all projects · Reflex</title>')
    expect(html).toContain('href="/_/errors?within=7d&amp;as=text"')
    expect(html).toMatch(/<a href="\/_\/errors\?within=7d" aria-current="true"/)
    expect(read).toMatch(/What is read: All projects\s+All projects 2 harbour 2 tram no answer/)
    expect(read).toContain('harbour berths.ts:4 in moor')
    expect(read).toContain('No answer from tram, so nothing there is counted.')
    expect(htmlOf()).not.toContain('class="scopes"')
  })
})
