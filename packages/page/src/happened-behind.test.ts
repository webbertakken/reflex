import {
  HappenedEventPage,
  HappenedGroupPage,
  HappenedPage,
  PageText,
  type DaysOfPage,
} from '@reflex/handover'
import {
  asleep,
  clock,
  course,
  event,
  lost,
  names,
  opened,
  sent,
  thereWith,
  today,
  type ThereGiven,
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

const pageOf = (there: ThereGiven = {}, span: DaysOfPage = 7) =>
  HappenedPage.of('mona/ferry', thereWith(there), span, clock)
const htmlOf = (there: ThereGiven = {}, span: DaysOfPage = 7) =>
  PageHtml.ofHappened(pageOf(there, span), setting)

const eventHtml = (words: readonly string[], there: ThereGiven = {}, span: DaysOfPage = 7) => {
  const page = HappenedEventPage.of('mona/ferry', thereWith(there), words, span, clock)
  if (page === null) throw new Error('there is no such event')
  return { html: PageHtml.ofHappenedEvent(page, setting), text: PageText.ofHappenedEvent(page) }
}

const groupHtml = (name: string, there: ThereGiven = {}) => {
  const page = HappenedGroupPage.of('mona/ferry', thereWith(there), name, 7, clock)
  if (page === null) throw new Error('there is no such group')
  return { html: PageHtml.ofHappenedGroup(page, setting), text: PageText.ofHappenedGroup(page) }
}

// docs/specs/004-interface-design/pages.md, "The page of one event" and "The page of a group"
describe('what lies behind what happens', () => {
  it('tells of one event, and leads to the others of its group', () => {
    const { html } = eventHtml(['send', 'fail', 'asleep'])

    expect(html).toContain('<a href="/mona/ferry/happened">What happened</a>')
    expect(html).toContain('<code>send</code><code>fail</code><code>asleep</code>')
    expect(html).toContain('href="/mona/ferry/happened/Sending?days=7">All of Sending</a>')
    expect(html).toContain('href="/mona/ferry/happened/send/fail/asleep?days=7&amp;as=text"')
    const rare = eventHtml(['send', 'fail', 'lost'], {
      daily: [event(lost.event, course(0, 1))],
      since: today,
    })
    expect(rare.html).toContain('/happened/send/fail/lost">Find out why</a>')
    const gone = eventHtml(['link', 'open'], {
      daily: [event(opened.event, course(9, ...Array.from({ length: 60 }, () => 0)))],
    })
    expect(gone.html).not.toContain('Find out why')
    expect(gone.html).not.toContain('Who did it')
  })

  it('has all kinds of something, each with the way to it, and the words of the code last', () => {
    const { html, text } = eventHtml(['send', 'fail'], { daily: [asleep, lost] })

    expect(readOf(html)).toMatch(/Which kinds Got worse: Asleep \d+/)
    expect(html).toContain('href="/mona/ferry/happened/send/fail/asleep?days=7"')
    expect(readOf(html)).toContain('People did all of it.')
    expect(readOf(html)).toMatch(/In the code: send fail/)
    expect(text).toMatch(/## Which kinds\n\n- Asleep: \d+/)
    expect(missingIn(text, html)).toEqual([])
  })

  it('says in how many hours or days something came out, where a line at each would say nothing', () => {
    const versions = Array.from({ length: 12 }, (_, nth) => ({
      name: `2.${nth}`,
      cameOut: clock.now - nth * 24 * 3_600_000,
    }))
    const { html, text } = eventHtml(['send', 'start'], { daily: [sent], versions }, 30)

    expect(readOf(html)).toContain('New versions came out on 12 of these days.')
    expect(html).not.toContain('A new version came out')
    expect(text).toContain('- New versions came out on 12 of these days.')
  })

  it('tells of a group, where a name of several events leads nowhere', () => {
    const { html } = groupHtml('Sending')

    expect(html).toContain('href="/mona/ferry/happened/send/start?days=7"')
    expect(html).toMatch(/<li>\s*<div>\s*<span class="nm"><b>Sends that failed</)
    expect(readOf(html)).toContain('Got worse: the receiver was asleep')
    expect(readOf(htmlOf({ names: { ...names, groups: [] } }))).toContain('Send')
    const gone = groupHtml('link', {
      names: { names: [], groups: [] },
      daily: [event(opened.event, course(0, 9, ...Array.from({ length: 40 }, () => 0)))],
    })
    expect(gone.html).not.toContain('What is in it')
    expect(readOf(gone.html)).toContain('Not in these days: Open.')
  })

  it('says how much of its group each thing is', () => {
    const { html, text } = groupHtml('link', {
      names: { names: [], groups: [] },
      daily: [opened, event(['link', 'copy'], course(5))],
    })

    expect(html).toMatch(/<small>\d+ % of all<\/small>/)
    expect(missingIn(text, html)).toEqual([])
  })

  it('names several events together without a way to them', () => {
    const wrong = {
      name: 'All that failed',
      means: 'A send failed.',
      events: [['send', 'fail'] as const],
      more: 'bad' as const,
    }
    const html = groupHtml('Sending', {
      names: {
        names: [wrong],
        groups: [{ name: 'Sending', means: 'Does it arrive?', holds: [wrong.name] }],
      },
    }).html

    expect(html).toMatch(/<div>\s*<span class="nm"><b>All that failed</)
    const { html: its } = eventHtml(['send', 'fail', 'lost'], {
      names: {
        names: [wrong],
        groups: [{ name: 'Sending', means: 'Does it arrive?', holds: [wrong.name] }],
      },
    })
    expect(its).toMatch(/<li>\s*<div>\s*<span\s*>All that failed</)
  })
})
