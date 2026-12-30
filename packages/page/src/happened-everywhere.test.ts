import { HappenedEverywherePage, HappenedPage, PageText } from '@reflex/handover'
import {
  at,
  clock,
  course,
  erredAt,
  event,
  hourly,
  lost,
  sent,
  thereWith,
  today,
} from '@reflex/handover/ferry'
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
const setting = { files, zone: 'UTC', asked: { days: '7' } }

/** Events that all went the same way, each from so many a day to more. */
const risen = (many: number) =>
  Array.from({ length: many }, (_, nth) =>
    event(['door', 'open', `${nth}`], course(10, 60 + nth, 62, 58, 60, 61, 30)),
  )

const ofAll = (...answers: Parameters<typeof HappenedEverywherePage.of>[0][number][]) => {
  const page = HappenedEverywherePage.of(answers, 7, clock)
  return {
    page,
    news: PageHtml.ofHappenedEverywhere(page, setting),
    field: PageHtml.ofFieldEverywhere(page, setting),
  }
}

const doorCalled = (name: string, action: string) => ({
  events: [['door', action]] as const,
  name,
  means: 'It moved.',
})

const errorsAt = (project: string, open: number, mended: number) => ({
  project,
  there: thereWith({
    daily: [sent],
    errors: course(0, 1),
    erred: [erredAt(37, course(0, open)), erredAt(38, course(0, mended), { isMended: true })],
  }),
})

// docs/specs/004-interface-design/pages.md, "What happens in all projects"
describe('what happens in all projects', () => {
  const ferry = { project: 'mona/ferry', there: thereWith() }
  const tram = {
    project: 'mona/tram',
    there: thereWith({ daily: [sent, lost, ...risen(3)], names: { names: [], groups: [] } }),
  }
  it('judges how much there was by what the makers say, in a colour and in a word', () => {
    const names = {
      names: [{ events: [sent.event], name: 'Files sent', means: 'Sent.', more: 'good' as const }],
      groups: [
        {
          name: 'Sending',
          means: 'Do they?',
          holds: ['Files sent'],
          called: ['file', 'files'] as const,
        },
      ],
    }
    const daily = [event(sent.event, course(3, 9, 9, 9, 9, 9, 9, 9))]
    const there = thereWith({ daily, names })
    const { news } = ofAll({ project: 'mona/ferry', there })
    const own = HappenedPage.of('mona/ferry', there, 7, clock)
    const field = readOf(PageHtml.ofField(own, setting))
    expect(field).toContain('Got better: 3.2 times')
    expect(readOf(PageHtml.ofHappened(own, setting))).toContain('3.2 times, better')

    expect(news).toMatch(/<span class="turn up good"\s*>[^<]+, better<\/span/)
  })

  it('has no number that its text does not have, in both looks', () => {
    const { page, news, field } = ofAll(ferry, tram)
    const text = PageText.ofHappenedEverywhere(page)

    expect(missingIn(text, news)).toEqual([])
    expect(missingIn(text, field)).toEqual([])
    expect(news).toContain('<b>What happened</b>')
    expect(news).toContain('href="/_/happened?days=7&amp;as=text"')
    expect(news).toContain('href="/_/field?days=7"')
  })

  it('says of each change at which project it is, and leads there', () => {
    const { news, field } = ofAll(ferry, tram)

    expect(readOf(news)).toMatch(
      /mona\/ ferry 793 files sent .*Went wrong: The receiver was asleep, 6\.1 times/,
    )
    expect(news).toContain('went wrong at <span class="its">mona/</span>ferry')
    expect(news).toMatch(
      /class="tale-of"[^]*?<a href="\/mona\/ferry\/happened\/send\/fail\/asleep\?days=7"/,
    )
    expect(news).toContain('href="/mona/tram/happened/door/open/2?days=7"')
    expect(news).toMatch(/<h2>\s*<a href="\/mona\/tram\/happened\?days=7"/)
    expect(field).toMatch(/<a class="nm" href="\/mona\/tram\/happened\?days=7"/)
    expect(readOf(field)).toContain('the project as a whole')
    expect(field.match(/<a\s+class="out /g)).toHaveLength(6)
  })

  it('has room for three stories of a project, and counts the others', () => {
    const { news } = ofAll(ferry, { ...tram, there: { ...tram.there, daily: [sent, ...risen(9)] } })

    expect(news).toMatch(/href="\/mona\/tram\/happened\?days=7"\s*>6 more</)
  })

  it('says of visitors by the hour that they are about so many', () => {
    const people = { counts: 'visitors' as const, course: course(480) }
    const { news } = ofAll({ project: 'mona/pier', there: thereWith({ daily: [sent], people }) })
    const day = HappenedEverywherePage.of(
      [{ project: 'mona/pier', there: thereWith({ daily: [sent], people }) }],
      1,
      clock,
    )

    expect(readOf(news)).toContain('pier 3,360 visitors')
    expect(readOf(PageHtml.ofHappenedEverywhere(day, setting))).toContain('pier about 720 visitors')
  })

  it('says how many errors came at each, with what is repaired by now apart, and leads to its problems', () => {
    const { news } = ofAll(errorsAt('mona/pier', 1, 0), errorsAt('mona/quay', 2, 588))

    expect(readOf(news)).toContain('In 7 days: 1 error.')
    expect(readOf(news)).toContain('In 7 days: 2 errors, and 588 of what is repaired by now.')
    expect(news).toMatch(/<a href="\/mona\/quay">In 7 days: 2 errors/)
    expect(news).toMatch(/<a href="\/mona\/pier\/37"/)
  })

  it('stands a young project over the same hours as the others', () => {
    const hours = Array.from({ length: 10 }, () => 30)
    const young = {
      project: 'mona/pier',
      there: thereWith({
        began: at('2026-11-26T05:00'),
        daily: [event(sent.event, hourly(...hours))],
      }),
    }
    const page = HappenedEverywherePage.of([ferry, young], 1, clock)

    expect(PageHtml.ofHappenedEverywhere(page, setting)).toContain('viewBox="-140 0 240 100"')
    const few = {
      ...young,
      there: { ...young.there, daily: [event(sent.event, hourly(...hours.map(() => 1)))] },
    }
    const marks = PageHtml.ofHappenedEverywhere(
      HappenedEverywherePage.of([ferry, few], 1, clock),
      setting,
    )
    // Ten of 24 hours, of which the first one stands behind 14 others.
    expect(marks).toMatch(/<circle\s+class=""\s+cx="60\.4%"/)
    const first = HappenedEverywherePage.of(
      [{ ...young, there: { ...young.there, began: at('2026-11-26T13:00') } }],
      1,
      clock,
    )
    expect(PageHtml.ofHappenedEverywhere(first, setting)).not.toContain('class="cols')
  })

  it('compares most of them in its field, or else has everything by when it came', () => {
    const young = { ...tram, there: { ...tram.there, began: (today - 3) * 86_400_000 } }
    const { field } = ofAll(ferry, { ...ferry, project: 'mona/pier' }, young)

    expect(field).toContain('class="field"')
    expect(readOf(field)).toContain('too new')
    const alone = ofAll(young).field
    expect(alone).not.toContain('class="field"')
    expect(alone).toMatch(/href="\/mona\/tram\/happened\/door\?days=7"/)
    const many = ['a', 'b', 'c', 'd', 'e', 'f'].map((one) => event([one, 'came'], course(3)))
    const wide = ofAll({ ...young, there: { ...young.there, daily: many } }).field
    expect(wide).toMatch(/href="\/mona\/tram\/happened\?days=7"\s*>2 more</)
  })

  it('leads nowhere from a name in the field that stands for several events', () => {
    const there = thereWith({
      began: at('2026-11-26T05:00'),
      daily: ['a', 'b'].flatMap((type) =>
        ['open', 'shut'].map((action) => event(['door', action, type], hourly(5, 5, 5, 5, 5))),
      ),
      names: {
        names: [doorCalled('Opened', 'open'), doorCalled('Shut', 'shut')],
        groups: [{ name: 'Doors', means: 'Which?', holds: ['Opened', 'Shut'] }],
      },
    })
    const page = HappenedPage.of('mona/pier', there, 1, clock)

    expect(PageHtml.ofField(page, setting)).toMatch(/<li>\s*<div>\s*<span class="nm">Opened</)
  })

  it('names who did not answer, and is calm when nothing happened anywhere', () => {
    const silent = 'mona/tram did not answer, so nothing of it is counted here.'
    const { news, field } = ofAll({ project: 'mona/tram', there: null })

    expect([readOf(news), readOf(field)]).toEqual([
      expect.stringContaining(
        `No project has told yet what people do in it. The first message that does shows here at once. ${silent}`,
      ),
      expect.stringContaining(silent),
    ])
    expect(news).not.toContain('<h2>')
  })
})
