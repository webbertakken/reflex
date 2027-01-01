import { FindPage, PageText } from '@reflex/handover'
import { clock, now, problem } from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { marked } from './marked.ts'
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
  notes: { all: 0, first: [] },
  pages: { all: 0, first: [] },
  since: null,
  events: {
    all: 1,
    first: [
      { is: 'event', event: ['build', 'end', '<b>'], name: 'build end <b>', count: 1193, far: 0 },
    ] as const,
  },
}

const htmlOf = (page: FindPage, asked: Record<string, string> = {}) =>
  PageHtml.ofFound(page, { files, zone: 'UTC', asked })

/** What stands of a problem that goes on, or came and stopped. */
const stateOf = (goesOn: boolean) => {
  const one = problem(51)
  const first = [{ ...one, rate: { ...one.rate, goesOn } }]
  const answers = [{ project: 'harbour', found: { ...found, problems: { all: 1, first } } }]
  return readOf(htmlOf(FindPage.of({ words: 'disk', kind: null, project: null }, answers, clock)))
}

// docs/specs/004-interface-design/parts.md, "Find"
describe('the page of what was found', () => {
  const page = FindPage.of(
    { words: 'harbour "end"', kind: null, project: null },
    [{ project: 'harbour', found }],
    clock,
  )
  const html = htmlOf(page, { find: 'harbour "end"', zone: 'UTC' })

  it('has every number of its text, and leads to each that was found', () => {
    expect(missingIn(PageText.ofFound(page), html)).toEqual([])
    expect(readOf(html)).toContain('1,193 times in 30 days')
    expect(html).toContain('<h3><a href="/harbour">harbour</a></h3>')
    expect(html).toContain('<h3><a href="/harbour/51">')
    expect(html).toContain('<a href="/harbour/happened/build/end/%3Cb%3E">')
    expect(html).toContain('kind=problems"')
  })

  it('says of each problem whether it needs somebody now, and since when it comes', () => {
    expect(stateOf(true)).toMatch(/problem 51\. 188 errors since .*Needs you/s)
    expect(stateOf(false)).toContain('Can wait')
  })

  it('leads on from a project whose name is all that was written', () => {
    const asked = { words: 'harbour', kind: null, project: null }
    const its = htmlOf(FindPage.of(asked, [{ project: 'harbour', found }], clock))

    expect(its).toMatch(/class="into"\s*><a href="\/harbour\/happened">What happened<\/a>/)
    expect(its).toMatch(/kind=problems&amp;in=harbour">9 problems<\/a>/)
  })

  it('has a field that holds what was asked, and keeps the time zone', () => {
    expect(html).toContain('value="harbour &quot;end&quot;"')
    expect(html).toContain('<input type="hidden" name="zone" value="UTC" />')
    expect(html).not.toContain('type="hidden" name="find"')
    expect(html).toContain('href="/?find=harbour+%22end%22&amp;zone=UTC&amp;as=text"')
  })

  it('has no part with nothing in it, and names who did not answer', () => {
    const nothing = htmlOf(
      FindPage.of(
        { words: 'x', kind: null, project: null },
        [{ project: 'tram', found: null }],
        clock,
      ),
    )

    expect(nothing).not.toContain('<h2>')
    expect(nothing).not.toContain('class="more"')
    expect(nothing).toContain('<p class="silent">Tram did not answer, so it may have more.</p>')
  })

  it('is one press away from every page', () => {
    expect(html).toMatch(/<a class="bar" id="to-find" href="\/\?find=" aria-label="Find"/)
  })

  it('lets somebody choose a kind and a project, and marks what they looked for', () => {
    const answers = [
      { project: 'harbour', found },
      { project: 'tram', found },
    ]
    const asked = { words: 'end', kind: 'problems', project: 'tram' } as const
    const chosen = htmlOf(FindPage.of(asked, answers, clock), {
      find: 'end',
      kind: 'problems',
      in: 'tram',
    })

    expect(chosen).toContain(
      '<a href="/?find=end&amp;kind=problems&amp;in=tram" aria-current="true">',
    )
    expect(chosen).toContain('<a href="/?find=end&amp;in=tram" >Everything</a>')
    expect(chosen).toContain('8 more. Add a word to the ones above.')
    expect(htmlOf(FindPage.of({ ...asked, kind: null }, answers, clock))).toContain(
      '<mark>end</mark>',
    )
  })

  it('leads to a project with nearly that name', () => {
    const none = { ...found, problems: { all: 0, first: [] }, events: { all: 0, first: [] } }
    const asked = { words: 'harbor', kind: null, project: null }

    expect(htmlOf(FindPage.of(asked, [{ project: 'harbour', found: none }], clock))).toMatch(
      /<h2>Did you mean\?<\/h2>.*<a href="\/harbour">/,
    )
  })

  it('says of a problem whether it needs somebody, and of an event what its own words are', () => {
    const asked = { words: 'disk', kind: null, project: null }
    const its = FindPage.of(asked, [{ project: 'harbour', found }], clock)
    const problems = its.problems.map((one) => ({ ...one, mark: 'only counted' as const }))
    const events = its.events.map((one) => ({ ...one, words: 'build end badly' }))

    expect(readOf(htmlOf(its))).toContain('Needs you')
    expect(readOf(htmlOf({ ...its, problems }))).toContain('Only counted')
    expect(htmlOf({ ...its, events })).toContain('<code>build end badly</code>')
    expect(marked('disk', []).html).toBe('disk')
  })
})
