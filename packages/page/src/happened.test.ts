import {
  HappenedEventPage,
  HappenedEverywherePage,
  HappenedGroupPage,
  HappenedPage,
  PageText,
  type DaysOfPage,
} from '@reflex/handover'
import {
  asleep,
  at,
  clock,
  course,
  event,
  hourly,
  inWeeks,
  lost,
  names,
  opened,
  problemsAt,
  sent,
  thereWith,
  today,
  versions,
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

const fieldOf = (there: ThereGiven = {}, span: DaysOfPage = 7) =>
  PageHtml.ofField(pageOf(there, span), setting)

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

const steady = (type: string, before: number, last = before / 2) =>
  event(['door', 'open', type], course(before, last))

/** Events that all went the same way, each from so many a day to more. */
const risen = (many: number) =>
  Array.from({ length: many }, (_, nth) =>
    event(['door', 'open', `${nth}`], course(10, 60 + nth, 62, 58, 60, 61, 30)),
  )

const out = (name: string, day: string) => ({ name, cameOut: at(`2026-11-${day}T09:00`) })

const labelsIn = (html: string) =>
  [...html.matchAll(/<text\s+class="scale"\s+x="[\d.]+%"\s+y="13"[^>]*>([^<]*)</g)].map(
    ([, name]) => name,
  )

const errorsIn = (page: string) => /<div class="errors-came">[^]*?<\/div>/.exec(page)?.[0] ?? ''

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('the news of what happens', () => {
  it('has no number that its text does not have', () => {
    expect(missingIn(PageText.ofHappened(pageOf()), htmlOf())).toEqual([])
    const story = eventHtml(['send', 'fail', 'asleep'])
    expect(missingIn(story.text, story.html)).toEqual([])
    const group = groupHtml('Sending')
    expect(missingIn(group.text, group.html)).toEqual([])
  })

  it('opens with what got worse the furthest, and leads to why and to all about it', () => {
    const html = htmlOf()

    expect(html).toContain('<h1>The receiver was asleep, 6.1 times as often.</h1>')
    expect(readOf(html)).toContain('793 files sent in 7 days, as many as the 7 days before.')
    expect(readOf(html)).toMatch(/Got worse The receiver was asleep, .* 159 was 26 before/)
    expect(readOf(html)).toContain(
      'The other machine did not wake up. It began on 23 November, when 2.8.0',
    )
    expect(html).toContain(
      'href="/mona/ferry/2026-11-23/happened/send/fail/asleep">Find out why</a>',
    )
    expect(html).toContain('href="/mona/ferry/happened/send/fail/asleep?days=7">All about it</a>')
    expect(html).toContain('href="/mona/ferry/happened?days=7&amp;as=text"')
    expect(readOf(html)).toContain(
      'Changed Status ask, 4.2 times as often. 270 was 65, since 24 November',
    )
  })

  it('shows five changes with their line, and folds the others away', () => {
    const html = htmlOf({ daily: [sent, ...risen(9)] })

    expect(html.match(/<b class="nm">Door open/g)).toHaveLength(5)
    expect(readOf(html)).toMatch(/ 4 more /)
    const most = htmlOf({ daily: [sent, ...risen(28)] })
    expect(readOf(most)).toMatch(/ 23 more /)
    expect(readOf(most)).toContain('11 others as well.')
    expect(htmlOf({ daily: [sent, ...risen(5)] })).not.toContain('<summary>')
    const one = htmlOf({ daily: [sent, ...risen(1)] })
    expect(one.match(/<b class="nm">Door open/g)).toHaveLength(1)
  })

  it('keeps to the days that were asked for in what lies behind it', () => {
    const html = htmlOf({}, 30)

    expect(html).toMatch(/href="\?days=30"\s+aria-current="true"/)
    expect(html).toContain('href="/mona/ferry/happened/Sending?days=30"')
    expect(htmlOf()).toContain('href="/mona/ferry/happened/Everything%20else?days=7"')
  })

  it('counts what is new in one line, with the most frequent of it behind that', () => {
    const fresh = Array.from({ length: 14 }, (_, nth) =>
      event(['plan', 'take', `${nth}`], course(0, 9)),
    )

    expect(readOf(htmlOf({ daily: [sent, ...fresh] }))).toMatch(
      /What is new 14 things only began in these 14 days\. plan take 0 .* 6 others came as well\./,
    )
    expect(htmlOf()).not.toContain('What is new')
  })

  it('names the problems that began on the day of a change, three at most', () => {
    const { html, text } = eventHtml(['send', 'fail', 'asleep'], {
      problems: problemsAt('2026-11-23T10:00'),
    })
    const many = htmlOf({
      problems: problemsAt(...Array.from({ length: 5 }, (_, nth) => `2026-11-23T1${nth}:00`)),
    })

    expect(html).toContain('<a href="/mona/ferry/37">Problem 37</a>')
    expect(readOf(html)).toContain('Problem 37 began then: The other machine does not answer.')
    expect(missingIn(text, html)).toEqual([])
    expect(many.match(/">Problem \d+<\/a>/g)).toHaveLength(3)
    expect(readOf(many)).toContain('2 more problems began then.')
  })

  it('has the errors of these days, in colour only when they changed', () => {
    const page = pageOf({ errors: course(4) })
    const html = PageHtml.ofHappened(page, setting)
    expect(missingIn(PageText.ofHappened(page), html)).toEqual([])
    expect(readOf(errorsIn(html))).toContain(
      '28 errors ▲ 8 % About one to every 28 files sent.'.replace('▲ ', ''),
    )
    expect(errorsIn(html).match(/<svg\s+class="cols"/g)).toHaveLength(1)
    expect(errorsIn(html)).not.toContain('class="shape')
    expect(errorsIn(htmlOf({ errors: course(4, 40, 42, 44, 21) }))).toContain('shape worse')
    expect(errorsIn(htmlOf())).toBe('')
  })

  it('goes by the week in a year, and says so under its line', () => {
    const daily = [inWeeks(sent, 700, 900, 400)]
    const there = thereWith({ daily, since: today - 800 })
    const page = HappenedEventPage.of('mona/ferry', there, ['send', 'start'], 365, clock)
    const html = page === null ? '' : PageHtml.ofHappenedEvent(page, setting)

    expect(html).toContain('51 weeks ago')
    expect(html).toContain('this week')
    expect(htmlOf({ daily, since: today - 800 }, 365)).toContain('href="?days=365"')
    expect(readOf(fieldOf({ daily, since: today - 800 }, 365))).toContain(
      'In fewer days every event stands here',
    )
  })

  it('has the columns of what it is there for where nothing changed', () => {
    const says = 'aria-label="793 files sent in 7 days, as many as the 7 days before."'
    const calm = { daily: [sent, lost] }

    expect(htmlOf(calm)).toContain(says)
    expect(labelsIn(htmlOf(calm))).toEqual(['2.8.0', '2.7.0'])
    expect(htmlOf()).not.toContain(says)
  })

  it('is one press away from the field, in the same days', () => {
    const html = htmlOf({}, 30)

    expect(html).toMatch(
      /href="\/mona\/ferry\/happened\?days=30"\s+aria-current="page"\s*>The news</,
    )
    expect(html).toMatch(/href="\/mona\/ferry\/field\?days=30"\s*>The field</)
  })

  it('is calm when nothing changed, and when nothing happened', () => {
    const calm = htmlOf({ daily: [sent] })
    expect(calm).toContain('Nothing changed more than usual.')
    expect(calm).not.toContain('class="also"')
    expect(calm).not.toContain('What else went wrong')

    const nothing = htmlOf({ daily: [], since: null })
    expect(readOf(nothing)).toContain('Nothing happened yet. No event came in the last year.')
    expect(nothing).not.toContain('class="times"')
    const gone = htmlOf({
      daily: [event(sent.event, course(0, 9, ...Array.from({ length: 40 }, () => 0)))],
    })
    expect(gone).toContain('One of which nothing came')
  })

  it('draws nothing of a single day, and compares nothing yet', () => {
    const html = htmlOf({ daily: [event(sent.event, course(0, 578))], since: today })

    expect(html).toContain('<h1>578 files sent today.</h1>')
    expect(html).not.toContain('class="cols')
    expect(html).toMatch(/<span class="turn\s*"\s*><\/span/)
    expect(eventHtml(['send', 'start'], { since: today }).html).not.toContain('class="cols')
  })

  it('has room for a project with hundreds of events in 64 KB, and so has the field', () => {
    const daily = Array.from({ length: 400 }, (_, nth) =>
      event(
        ['door', 'open', `a door with a rather long name, number ${nth}`],
        nth % 20 === 0
          ? course(1000, 6000, 6200, 5800, 6000, 6100, 3000)
          : course(1200 + 2 * nth, 600 + nth),
      ),
    )
    const fresh = Array.from({ length: 30 }, (_, nth) =>
      event(['door', 'close', `a door with a rather long name, number ${nth}`], course(0, 9)),
    )
    const its = daily.map(({ event: one }, nth) => ({
      events: [one],
      name: `A door with a rather long name, number ${nth}, was opened`,
      means: 'Somebody went through one of the doors of the harbour.',
      more: 'bad' as const,
    }))
    const groups = Array.from({ length: 40 }, (_, nth) => ({
      name: `The doors of quay ${nth}`,
      means: 'Who goes through these doors, and how often?',
      holds: its.slice(nth * 10, nth * 10 + 10).map(({ name }) => name),
    }))
    const html = htmlOf({ daily: [...daily, ...fresh], names: { names: its, groups } })

    const field = fieldOf({ daily: [...daily, ...fresh], names: { names: its, groups } })
    expect(new TextEncoder().encode(html).length).toBeLessThan(64 * 1024)
    expect(new TextEncoder().encode(field).length).toBeLessThan(64 * 1024)
    expect(html.match(/<svg\s+class="cols"/g)?.length).toBe(5)
    expect(html.match(/<svg\s+class="parts"/g)).toHaveLength(8)
    expect(html.match(/<li>\s*<a[^>]*><span\s*>The doors of quay/g)).toHaveLength(32)
  })
})

// docs/specs/004-interface-design/pages.md, "The field"
describe('the field', () => {
  it('has no number that its text does not have, and every group of the news', () => {
    const html = fieldOf()

    expect(missingIn(PageText.ofHappened(pageOf()), html)).toEqual([])
    expect(html).toContain('href="/mona/ferry/field?days=7&amp;as=text"')
    expect(html).toContain('<h1>The receiver was asleep, 6.1 times as often.</h1>')
    expect(html).toContain('href="/mona/ferry/happened/Everything%20else?days=7"')
    expect(html).toMatch(/href="\/mona\/ferry\/field\?days=7"\s+aria-current="page"\s*>The field</)
  })

  it('stands what changed at its place, with its name towards the middle', () => {
    const html = fieldOf({
      daily: [
        sent,
        event(asleep.event, course(4, 60, 62, 58, 60, 61, 30)),
        event(opened.event, course(200, 10, 10, 10, 10, 10, 10, 5)),
      ],
    })

    expect(html).toMatch(
      /class="out bad more-often"\s+href="\/mona\/ferry\/happened\/send\/fail\/asleep\?days=7"/,
    )
    expect(html).toMatch(/<svg width="4\.0%" height="1"><\/svg>\s*<\/a\s*>/)
    expect(html).toMatch(/class="out bad less-often"/)
    expect(readOf(html)).toContain('the receiver was asleep 335 , was 26')
  })

  it('names twelve changes, and counts the others in their group', () => {
    const html = fieldOf({ daily: [sent, ...risen(20)], names: { names: [], groups: [] } })

    expect(html.match(/class="out /g)).toHaveLength(12)
    expect(html).toMatch(/href="\/mona\/ferry\/happened\/door\?days=7"\s*>8 more changed</)
  })

  it('has a dot for what stayed as it was, larger when it comes more often', () => {
    const daily = [steady('a', 2), steady('b', 20), steady('c', 200), steady('rare', 0.2)]
    const html = fieldOf({ daily, names: { names: [], groups: [] } })

    const dots = [...html.matchAll(/stroke-width="(\d+)"\s+d="([^"]*)"/g)].map(
      ([, size, places]) => [size, places],
    )
    expect(dots).toEqual([
      ['6', 'M500 50h0'],
      ['10', 'M500 50h0'],
      ['22', 'M500 50h0'],
    ])
    expect(html).toContain('class="whole" d="M500 12V88"')
  })

  it('leaves out of its places what only began', () => {
    const html = fieldOf({ daily: [sent, event(['door', 'open'], course(0, 30))] })

    expect(html.match(/class="whole"/g)).toHaveLength(1)
    expect(readOf(html)).toContain('1 thing only began in these 14 days.')
  })

  it('names the groups of which nothing came', () => {
    const quiet = { name: 'Naps', means: 'Who sleeps?', holds: ['the receiver was asleep'] }
    const html = fieldOf({
      daily: [sent, event(asleep.event, course(5, ...Array.from({ length: 20 }, () => 0)))],
      names: { ...names, groups: [...(names.groups ?? []), quiet] },
    })

    expect(readOf(html)).toMatch(/Not in these days: Naps ?\./)
  })

  it('is a plain list until there is something to hold it against, and calm without any', () => {
    const young = fieldOf({ since: today - 3 })
    expect(readOf(young)).toContain('From then on every event stands here')
    expect(young).not.toContain('class="field"')
    expect(young).toContain('class="rows"')

    const nothing = fieldOf({ daily: [], since: null })
    expect(readOf(nothing)).toContain('Nothing happened yet.')
    expect(nothing).not.toContain('class="views"')
  })
})

// docs/specs/004-interface-design/parts.md, "A line of days"
const ofAll = (...answers: Parameters<typeof HappenedEverywherePage.of>[0][number][]) => {
  const page = HappenedEverywherePage.of(answers, 7, clock)
  return {
    page,
    news: PageHtml.ofHappenedEverywhere(page, setting),
    field: PageHtml.ofFieldEverywhere(page, setting),
  }
}

// docs/specs/004-interface-design/pages.md, "What happens in all projects"
describe('what happens in all projects', () => {
  const ferry = { project: 'mona/ferry', there: thereWith() }
  const tram = {
    project: 'mona/tram',
    there: thereWith({ daily: [sent, lost, ...risen(3)], names: { names: [], groups: [] } }),
  }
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

    expect(readOf(news)).toContain('Got worse at mona/ ferry')
    expect(news).toContain('at <span class="its">mona/</span>ferry')
    expect(news).toContain('href="/mona/ferry/happened/send/fail/asleep?days=7">All about it</a>')
    expect(news).toContain('href="/mona/tram/happened/door/open/2?days=7"')
    expect(news).toMatch(/<li>\s*<a href="\/mona\/tram\/happened\?days=7"/)
    expect(field).toMatch(/<a class="nm" href="\/mona\/tram\/happened\?days=7"/)
    expect(readOf(field)).toContain('the project as a whole')
    expect(field.match(/<a\s+class="out /g)).toHaveLength(6)
  })

  it('says at which project each stands that is folded away', () => {
    const { news } = ofAll(ferry, { ...tram, there: { ...tram.there, daily: risen(9) } })

    expect(readOf(news)).toMatch(/ 6 more /)
    expect(readOf(news)).toMatch(/was \d+ at mona\/ tram/)
  })

  it('compares those that it can, and says so of a field where it can none', () => {
    const young = { ...tram, there: { ...tram.there, began: (today - 3) * 86_400_000 } }

    expect(ofAll(ferry, young).field).toContain('class="field"')
    const { field } = ofAll(young)
    expect(field).not.toContain('class="field"')
    expect(field).toContain('<h2>Every project</h2>')
  })

  it('names who did not answer, and is calm when nothing happened anywhere', () => {
    const silent = 'mona/tram did not answer, so nothing of it is counted here.'
    const { news, field } = ofAll({ project: 'mona/tram', there: null })

    expect([readOf(news), readOf(field)]).toEqual([
      expect.stringContaining(`Nothing happened yet. No event came in the last year. ${silent}`),
      expect.stringContaining(silent),
    ])
    expect(news).not.toContain('<h2>')
  })
})

// docs/specs/004-interface-design/parts.md, "Columns"
describe('the columns', () => {
  it('are in the colour of a change since it began, and quieter before what the page is about', () => {
    const { html } = eventHtml(['send', 'fail', 'asleep'])
    const [, old, before, since] =
      /<path\s+class="old"\s+d="([^"]*)"\s*\/>\s*<path\s+d="([^"]*)"\s*\/>\s*<path\s+class="bad"\s+d="([^"]*)"/.exec(
        html,
      ) ?? []

    expect([old, before, since].map((path) => path?.match(/v/g)?.length)).toEqual([23, 3, 4])
    expect(since).toBe('M265 100v-91m10 91v-95m10 95v-100m10 100v-48m10 48')
    expect(html).toMatch(/y="38"[^>]*>44</)
  })

  it('stand for hours in a day, over those of the day before', () => {
    const { html } = eventHtml(['send', 'start'], {}, 1)
    const beside = /<path\s+class="before"\s+d="([^"]*)"/.exec(html)?.[1]

    expect(beside?.match(/[ML]/g)).toHaveLength(24)
    expect(html).toContain('The same hours of the day before')
    expect(html).toContain('>yesterday, 15:00<')
    expect(html).toContain('>now<')
    expect(html).not.toContain('class="old"')
  })

  it('mark no hour in which nothing came', () => {
    const { html } = eventHtml(
      ['send', 'fail', 'asleep'],
      { daily: [sent, event(asleep.event, hourly(5))] },
      1,
    )

    expect(html).toMatch(/<path\s+d="M5 100(m10 0){23}v-100m10 100"/)
  })

  it('names the version of the change, and others where there is room', () => {
    const daily = [sent, asleep]
    const crowded = [
      out('2.7.8', '21'),
      out('2.7.9', '22'),
      ...versions.slice(1),
      out('2.8.1', '24'),
      out('2.8.2', '25'),
    ]

    expect(labelsIn(htmlOf({ daily, versions: crowded }))).toEqual(['2.8.0'])
    expect(labelsIn(htmlOf({ daily }))).toEqual(['2.8.0', '2.7.0'])
    expect(labelsIn(eventHtml(['send', 'fail', 'lost'], { versions: crowded }).html)).toEqual([
      '2.8.2',
    ])
  })

  it('knows a commit by its first letters, and keeps a name at its edge within it', () => {
    const digest = '0123456789abcdef0123456789abcdef01234567'
    const { html } = eventHtml(['link', 'open'], {
      versions: [
        { name: '1.0.0', cameOut: at('2026-10-29T09:00') },
        { name: digest, cameOut: at('2026-11-26T09:00') },
      ],
    })

    expect(labelsIn(html)).toEqual(['0123456', '1.0.0'])
    expect(html).toMatch(/x="98\.3%"\s+y="13"\s+text-anchor="end"\s*>0123456</)
    expect(html).toMatch(/x="5%"\s+y="13"\s+text-anchor="start"\s*>1\.0\.0</)
  })

  it('is as long as there are days, and all in one colour of what did not change', () => {
    const { html } = eventHtml(['send', 'start'], { since: today - 3 })

    expect(html).toContain('3 days ago')
    expect(html).not.toContain('class="old"')
    expect(html).toContain(
      'aria-label="At most 122 on one day, 25 November, and 122 a day on average."',
    )
  })
})

describe('a project that is young', () => {
  it('has no times to choose from on its first day, and the longest that it has is the page', () => {
    const first = htmlOf({ since: today })
    const later = htmlOf({ since: today - 3 }, 30)

    expect(first).not.toContain('class="times"')
    expect(readOf(first)).toContain(
      'Files sent in each time. It stands beside the 7 days before from 10 December on. Days are in UTC.',
    )
    expect(later.match(/<a href="\?days=/g)).toHaveLength(2)
    expect(later).toMatch(/href="\?days=7"\s+aria-current="true"/)
  })

  it('has a link behind a press for each group of which nothing came', () => {
    const quiet = { name: 'Naps', means: 'Who sleeps?', holds: ['the receiver was asleep'] }
    const html = htmlOf({
      daily: [sent, event(asleep.event, course(5, ...Array.from({ length: 20 }, () => 0)))],
      names: { ...names, groups: [...(names.groups ?? []), quiet] },
    })

    expect(html).toContain('<a href="/mona/ferry/happened/Naps?days=7">Naps</a>')
    expect(html).toContain('<p>Does it arrive?</p>')
    expect(readOf(html)).toContain('One of which nothing came')
  })

  it('has one error', () => {
    const html = errorsIn(
      htmlOf({ daily: [event(sent.event, course(0, 1))], errors: course(0, 1), since: today - 1 }),
    )

    expect(readOf(html)).toMatch(/1 error(?!s)/)
  })
})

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
    expect(rare.html).not.toContain('Find out why')
    const gone = eventHtml(['link', 'open'], {
      daily: [event(opened.event, course(0, 9, ...Array.from({ length: 40 }, () => 0)))],
    })
    expect(gone.html).not.toContain('Who did it')
  })

  it('tells of a group, where a name of several events leads nowhere', () => {
    const { html } = groupHtml('Sending')

    expect(html).toContain('href="/mona/ferry/happened/send/start?days=7"')
    expect(html).toMatch(/<li>\s*<div>\s*<span class="nm"><b>Sends that failed</)
    expect(readOf(html)).toContain('Got worse: the receiver was asleep')
    expect(readOf(htmlOf({ names: { ...names, groups: [] } }))).toContain('send')
    const gone = groupHtml('link', {
      names: { names: [], groups: [] },
      daily: [event(opened.event, course(0, 9, ...Array.from({ length: 40 }, () => 0)))],
    })
    expect(gone.html).not.toContain('What is in it')
    expect(readOf(gone.html)).toContain('Not in these days: Open.')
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
