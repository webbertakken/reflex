import { FirstPage, PageText, ProjectPage } from '@reflex/handover'
import { clock, nothingThere, problem, quiet, since, wholeOf } from '@reflex/handover/night'
import { report, taken } from '@reflex/handover/reported'
import type { News, ReportWhole } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { readOf } from './read-page.ts'

const files = { sentences: '/s', mono: '/m', script: '/x', wayIn: '/w', account: '/a', lines: '/l' }
const setting = { files, zone: 'UTC', asked: {} }
const NONE = { all: 0, first: [] }

const newsWith = (state: 'asking' | 'in hand', one: Partial<ReportWhole> = {}): News => ({
  ...quiet,
  reports: {
    asking: NONE,
    waiting: NONE,
    'in hand': NONE,
    [state]: { all: 1, first: [{ ...report, title: '<b>Jumps</b> [back]', ...one }] },
  },
})
const firstWith = (...of: Parameters<typeof newsWith>) =>
  PageHtml.of(
    FirstPage.of([{ project: 'mona/harbour', news: newsWith(...of) }], since, clock),
    setting,
  )

const pageOf = (reported: number) => {
  const whole = { ...wholeOf(newsWith('asking')), reported }
  return ProjectPage.of('mona/harbour', whole, nothingThere, clock)
}

// docs/specs/016-reports/reports.md, "Whose turn it is"
describe('a report on a card', () => {
  it('has what its reporter wrote and saw, and no word of it as a tag or a blank', () => {
    const html = firstWith('asking', { details: 'I chose Saturday.', picture: 'captured' })

    expect(html).toContain('<h3><q>&lt;b&gt;Jumps&lt;/b&gt; [back]</q></h3>')
    expect(html).toContain('<q>I chose Saturday.</q>')
    expect(html).toContain('<a class="shot" href="/mona/harbour/reports/12/picture">')
    expect(html).toContain('<span class="id">A bug from Ada, 07:40</span>')
    expect(html).toContain('href="/mona/harbour/reports/12">More about it</a>')
    expect(firstWith('asking', { picture: 'captured' })).toContain('class="shot"')
    expect(firstWith('asking')).not.toContain('class="reported"')
  })

  it('can be handed over or left there, and is answered on its own page', () => {
    const html = firstWith('asking')

    expect(html.match(/action="\/mona\/harbour\/reports\/12"/g)).toHaveLength(2)
    expect(html).toMatch(/<a class="choice full" href="\/mona\/harbour\/reports\/12#answer"/)
  })

  it('stands among what agents do while one has it', () => {
    const html = firstWith('in hand', { task: taken })

    expect(html).toContain('<h4><a href="/mona/harbour/reports/12"><q>&lt;b&gt;Jumps')
    expect(readOf(html)).toContain('An agent has worked on it for')
  })
})

describe('a problem that people wrote about', () => {
  it('says how many did beside how bad it is', () => {
    const first = [problem(51, { wrote: 2 })]
    const problems = { ...quiet.problems, new: { all: 1, first } }
    const news = { ...quiet, problems, pressing: { new: 1, back: 0 } }
    const page = FirstPage.of([{ project: 'mona/harbour', news }], since, clock)

    expect(PageHtml.of(page, setting)).toContain('<b>2 people wrote about it.</b>')
  })
})

describe('the page of a project that has reports', () => {
  it('leads to all of them, and says of none that somebody reads whose it is', () => {
    const html = PageHtml.ofProject(pageOf(12), setting)

    expect(html).toContain('<a href="/mona/harbour/reports">12 reports from people</a>')
    expect(html).toContain('<div class="who at-home">')
    expect(PageText.ofProject(pageOf(1))).toContain(
      '- 1 report from people\n  - more: reflex show mona/harbour/reports',
    )
    expect(PageHtml.ofProject(pageOf(0), setting)).not.toContain('from people')
  })
})
