import {
  HappenedEventPage,
  HappenedGroupPage,
  HappenedPage,
  HappenedTimingPage,
  PageText,
  type DaysOfPage,
} from '@reflex/handover'
import {
  clock,
  course,
  event,
  sent,
  slower,
  taken,
  thereWith,
  timing,
  today as day,
} from '@reflex/handover/ferry'
import type { HappenedThere } from '@reflex/ledger'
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
const setting = { files, zone: 'UTC', asked: {} }

const NONE = course(0)

const thereOf = (daily: HappenedThere['daily'], names: readonly string[] = ['Opening a file']) =>
  thereWith({
    names: { names: [], groups: [], timings: names.map((name) => timing(name)) },
    daily: [sent, ...daily],
  })

const timingHtml = (there = thereOf(slower), span: DaysOfPage = 7) => {
  const page = HappenedTimingPage.of('mona/ferry', there, 'Opening a file', span, clock)
  if (page === null) throw new Error('there is no such timing')
  return { html: PageHtml.ofHappenedTiming(page, setting), text: PageText.ofHappenedTiming(page) }
}

const newsOf = (there = thereOf(slower)) => {
  const page = HappenedPage.of('mona/ferry', there, 7, clock)
  return { html: PageHtml.ofHappened(page, setting), text: PageText.ofHappened(page), page }
}

const pathOf = (html: string) => /class="line gaps tall"[^]*?<path d="([^"]*)"/.exec(html)?.[1]

// docs/specs/004-interface-design/pages.md, "The page of a timing"
describe('the page of how long something takes', () => {
  it('has no number that its text does not have', () => {
    const { html, text } = timingHtml()

    expect(missingIn(text, html)).toEqual([])
    expect(readOf(html)).toContain(
      'Opening a file : 1.1 s at most, for three of four in 7 days The 7 days before it was 750 ms. Opening a file, from the press on.',
    )
    expect(html).toMatch(/<b>1.1 s<\/b\s*><span class="turn">was 750 ms</)
    expect(html).toContain('Got worse')
    expect(html).toContain('29 days ago')
  })

  it('has a bar for each range, until the last one into which anything fell', () => {
    const { html } = timingHtml()

    expect(
      html.match(/<li>\s*<div\s*class="[a-z]+"\s*>\s*<span>(up to |over |[\d.]+ (ms )?to )/g),
    ).toHaveLength(3)
    expect(html.match(/<rect width="\d+%"/g)).toHaveLength(3)
  })

  it('says how many of them were good, and marks up to where that is', () => {
    const { html } = timingHtml()
    const plain = { good: undefined, poor: undefined }
    const names = { names: [], groups: [], timings: [timing('Opening a file', plain)] }

    expect(readOf(html)).toMatch(/74 % ?good 26 % ?could be better/)
    expect(html).toContain('class="good-up-to"')
    expect(readOf(html)).toContain('Up to here it is good')
    const unrated = timingHtml(thereWith({ names, daily: slower })).html
    expect(unrated).not.toContain('class="how-good"')
    expect(unrated).not.toContain('class="good-up-to"')
  })

  it('draws its line with a gap where there were too few, and none of a single day', () => {
    const few = taken('Opening a file', [course(8, 8, 2, 8), NONE, NONE, NONE])
    const one = taken('Opening a file', [course(0, 8), NONE, NONE, NONE])

    expect(pathOf(timingHtml(thereOf(few)).html)).toMatch(/^M0 52(L\d+ 52)+M29 52h0$/)
    expect(pathOf(timingHtml(thereOf(one)).html)).toBeUndefined()
    expect(timingHtml(thereOf(one)).html).toMatch(/<b>too few<\/b/)
    expect(timingHtml(thereOf(one)).html).not.toContain('days ago')
  })
})

describe('how long it takes, on the page of what happens', () => {
  it('leads to the page of each, with how good it is and what it was', () => {
    const { html, text } = newsOf()

    expect(missingIn(text, html)).toEqual([])
    expect(html).toContain('href="/mona/ferry/happened/Opening%20a%20file?days=7"')
    expect(html).toContain('<i class="shape fair"></i>could be better</span>')
    expect(readOf(html)).toContain('Got worse: was 750 ms')
  })

  it('says nothing twice, nor what nobody knows', () => {
    const steady = taken('Opening a file', [course(20), NONE, NONE, NONE])
    const few = taken('Opening a file', [course(0, 1), NONE, NONE, NONE])

    expect(newsOf(thereOf(steady)).html).toMatch(
      /<\/i>good<\/span\s*><span class="turn"\s*><\/span/,
    )
    expect(readOf(newsOf(thereOf(few)).html)).toMatch(/Too few to tell: Opening a file ?\./)
    expect(newsOf(thereOf(few)).html).not.toContain('Three of four')
    expect(readOf(newsOf(thereOf(few)).html)).toContain(
      'Nothing came often enough to tell. 1 is timed',
    )
  })

  it('has no word for how good it is where its makers have none, and counts those with too few', () => {
    const names = {
      names: [],
      groups: [],
      timings: [
        timing('Opening a file', { good: undefined, poor: undefined }),
        timing('Closing it'),
        timing('Printing it'),
      ],
    }
    const steady = taken('Opening a file', [course(20), NONE, NONE, NONE])

    expect(newsOf(thereWith({ names, daily: [sent, ...steady] })).html).not.toContain(
      'class="rated',
    )
    expect(readOf(newsOf(thereWith({ names, daily: [sent] })).html)).toContain('3 are timed')
  })

  it('has a row on its first day', () => {
    const today = taken('Opening a file', [course(0, 40), NONE, NONE, NONE])
    const { html } = newsOf({ ...thereOf(today), began: day * 86_400_000 })

    expect(html).toContain('<b>500 ms</b')
  })

  it('is one press away from the page of one of its ranges', () => {
    const words = ['Opening a file', 'took', 'range 1']
    const page = HappenedEventPage.of('mona/ferry', thereOf(slower), words, 7, clock)

    expect(page && readOf(PageHtml.ofHappenedEvent(page, setting))).toContain(
      'It is a range of Opening a file',
    )
  })

  it('names those that have no row', () => {
    const names = Array.from({ length: 10 }, (_, nth) => `Step ${nth}`)
    const daily = names.flatMap((name) => taken(name, [course(20), NONE, NONE, NONE]))

    expect(readOf(newsOf(thereOf(daily, names)).html)).toMatch(
      /2 more As well: Step 8 ?, Step 9 ?\./,
    )
  })
})

describe('the page of steps', () => {
  it('has a bar as long as its share of the first, and how many went on', () => {
    const steps = ['opened', 'paired']
    const there = thereWith({
      daily: [event(['tour', 'opened'], course(20)), event(['tour', 'paired'], course(5))],
      names: {
        names: [
          { events: [['tour', 'opened']], name: 'opened', means: 'A step.' },
          { events: [['tour', 'paired']], name: 'paired', means: 'A step.' },
          { events: [['tour', 'sent']], name: 'gone', means: 'A step.' },
        ],
        groups: [{ name: 'The tour', means: 'How far?', holds: [...steps, 'gone'], inOrder: true }],
      },
    })
    const page = HappenedGroupPage.of('mona/ferry', there, 'The tour', 7, clock)
    const html = page === null ? '' : PageHtml.ofHappenedGroup(page, setting)

    expect(page === null ? [] : missingIn(PageText.ofHappenedGroup(page), html)).toEqual([])
    expect(html).toContain('25 of 100 went on')
    expect(html).toContain('<rect width="25%"')
    expect(html).toContain('href="/mona/ferry/happened/tour/paired?days=7"')
    expect(html).toMatch(/<li>\s*<div>\s*<span>gone</)
    expect(html).not.toContain('What is in it')
  })
})
