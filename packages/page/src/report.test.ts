import { ReportPage, ReportsPage, ReportText } from '@reflex/handover'
import { clock, now } from '@reflex/handover/night'
import { answer, asking, lookedAt, report, taken } from '@reflex/handover/reported'
import type { ReportLookedAt, ReportWhole } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { readOf } from './read-page.ts'

const files = { sentences: '/s', mono: '/m', script: '/x', wayIn: '/w', account: '/a', lines: '/l' }
const setting = { files, zone: 'UTC', asked: {} }

const theirs = '<b>The timetable</b> [jumps]'
const seen = (more: Partial<ReportWhole>, its: Partial<Omit<ReportLookedAt, 'report'>> = {}) =>
  lookedAt(
    { title: theirs, ...more },
    {
      history: [{ at: now, did: { does: 'put', byItself: false } }],
      newest: '1.4.3',
      ...its,
    },
  )
const htmlOf = (...of: Parameters<typeof seen> | []) =>
  PageHtml.ofReport(ReportPage.of('mona/harbour', seen(of[0] ?? {}, of[1]), clock), setting)

const listOf = (words: string, hasMore: boolean, ...its: Partial<ReportWhole>[]) =>
  PageHtml.ofReports(
    ReportsPage.of(
      'mona/harbour',
      { all: its.length, reports: its.map((one) => ({ ...report, ...one })), hasMore },
      words,
      clock,
    ),
    setting,
  )

const whole: Partial<ReportWhole> = {
  details: 'I chose Saturday.',
  version: '1.4.2',
  page: '/timetable',
  context: [['Dialog', '<Settings>']],
  errors: [{ at: '2026-12-26T07:39:00Z', said: 'TypeError: <num>' }],
  picture: 'captured',
  answers: [{ ...answer, hasPicture: true, stars: { given: 3, words: 'Nearly.', at: now } }],
  stands: 'done',
  points: 2,
}

// docs/specs/016-reports/reports.md, "Its page"
describe('the page of a report', () => {
  it('has the words of its reporter letter for letter, and none of them as a tag', () => {
    const html = htmlOf(whole)

    expect(html).toContain('<h1><q>&lt;b&gt;The timetable&lt;/b&gt; [jumps]</q></h1>')
    expect(html).toContain(
      '<title>&lt;b&gt;The timetable&lt;/b&gt; [jumps] · mona/harbour · Reflex',
    )
    expect(html).toContain('&lt;Settings&gt;')
    expect(html).toContain('TypeError: &lt;num&gt;')
    expect(html).not.toContain('<b>The timetable')
  })

  it('has the pictures, the stars and the points', () => {
    const html = htmlOf(whole)

    expect(html).toContain(
      '<img src="/mona/harbour/reports/12/picture" alt="The page as Ada saw it"',
    )
    expect(html).toContain('src="/mona/harbour/reports/12/answers/1/picture"')
    expect(readOf(html)).toContain('3 of 5 stars')
    expect(html.match(/class="given"/g)).toHaveLength(3)
    expect(readOf(html)).toContain('It earned Ada 2 points.')
    expect(readOf(htmlOf({ ...whole, points: 1 }))).toContain('It earned Ada 1 point.')
  })

  it('has a form for each choice, of which the answer opens in its place', () => {
    const html = htmlOf()

    expect(html.match(/<form method="post" action="\/mona\/harbour\/reports\/12"/g)).toHaveLength(4)
    expect(html).toContain('<button class="choice first" >Let an agent repair it</button>')
    expect(readOf(html)).toContain('Answer it yourself')
    expect(html).toMatch(/name="version"\s+value="1.4.3"/)
    expect(htmlOf({}, { newest: null })).toMatch(/name="version"\s+value=""/)
    expect(html).toMatch(/<button class="choice" name="does" value="decline" formnovalidate/)
  })

  it('stays quiet once it was answered, and lets nobody answer while an agent has it', () => {
    const answered = readOf(htmlOf(whole))
    expect(answered).toContain('Say more to Ada')
    expect(answered).toContain('Let an agent take it up again')
    expect(answered).not.toContain('Without you')

    expect(htmlOf({ task: taken })).not.toContain('<form')
    expect(readOf(htmlOf({ task: asking }))).toContain('Which day? said by mender-1')
  })

  it('leads to what it goes with, and to who wrote the same', () => {
    const others = [
      { number: 13, title: '<i>It</i>', reporter: { ...report.reporter, name: 'Ben' } },
    ]
    const html = htmlOf({ joined: { problem: 51 } }, { others })

    expect(html).toContain('It goes with <a href="/mona/harbour/51">problem 51</a>.')
    expect(html).toContain('<a href="/mona/harbour/reports/13"><q>&lt;i&gt;It&lt;/i&gt;</q></a>')
    expect(html).not.toContain('name="to"')
    expect(htmlOf()).toMatch(/<input id="to" name="to"/)
    expect(htmlOf({}, { mayGoWith: 51 })).toContain('<input type="hidden" name="to" value="51" />')
  })

  it('opens what is too long to stand beside the choices', () => {
    const html = htmlOf({ details: 'So many words. '.repeat(40) })

    expect(html).toMatch(/<details class="wrote">/)
    expect(htmlOf(whole)).toContain('<p class="wrote">I chose Saturday.</p>')
  })

  it('says so when nothing came along but the words', () => {
    const bare = seen({}, { history: [] })
    const html = PageHtml.ofReport(ReportPage.of('mona/harbour', bare, clock), setting)

    expect(readOf(html)).toContain('Ada sent these words, and nothing else came along.')
    expect(readOf(htmlOf())).not.toContain('nothing else came along')
  })

  it('has its facts in its text', () => {
    const text = ReportText.of('mona/harbour', seen(whole), clock)

    for (const fact of ['I chose Saturday.', '1.4.2', '/timetable', '3 of 5 stars', 'Nearly.'])
      expect(text).toContain(fact)
  })
})

// "The list"
describe('the list of reports', () => {
  it('leads to each, says how it stands, and finds one by its words', () => {
    const html = listOf('"two"', false, { title: theirs })

    expect(html).toContain('<a href="/mona/harbour/reports/12"')
    expect(html).toContain('<q>&lt;b&gt;The timetable&lt;/b&gt; [jumps]</q>')
    expect(readOf(html)).toContain('Waits for you')
    expect(html).toMatch(/name="find"\s+value="&quot;two&quot;"/)
    expect(html).not.toContain('Older ones')
  })

  it('goes on to the older ones', () => {
    expect(listOf('', true, {})).toContain(
      '<a href="/mona/harbour/reports?before=12">Older ones</a>',
    )
  })
})
