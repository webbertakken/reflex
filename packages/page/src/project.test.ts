import { Clock, FirstPage, PageText, ProjectPage, type HeldUp } from '@reflex/handover'
import * as ferry from '@reflex/handover/ferry'
import {
  answer,
  clock,
  nothingThere,
  now,
  problem,
  since,
  tram,
  wholeOf,
} from '@reflex/handover/night'
import type { News, ProjectWhole } from '@reflex/ledger'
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

const november = 2026 * 12 + 10

const months = [1000, 900, 800].map((by, nth) => ({
  period: { month: november - nth },
  by,
  fresh: 400,
  cameBack: [0.5, 0.05][nth] ?? null,
  threeMonths: nth === 0 ? 200 : null,
}))

const pageWith = (
  used: Partial<ProjectWhole['usedOverTime']>,
  users: News['users'] = 'visitors',
  news: Partial<News> = {},
) => ProjectPage.of('tram', wholeOf({ ...news, users }, used, [problem(5)]), nothingThere, clock)

const htmlOf = (page: ProjectPage) =>
  PageHtml.ofProject(page, { files, zone: 'UTC', asked: { zone: 'UTC' } })

const columnsOf = (html: string, kind: string) =>
  [
    ...html.matchAll(
      new RegExp(
        `<rect class="${kind}" x="([^"]*)" y="([^"]*)" width="([^"]*)" height="([^"]*)"`,
        'g',
      ),
    ),
  ].map(([, x, y, width, height]) => [x, y, width, height].join(' '))

const namesIn = (html: string) => [...html.matchAll(/<h2 id="([^"]*)"/g)].map(([, id]) => id)

/** Where the first page of these leads for what happened. */
const wayOf = (...answers: Parameters<typeof FirstPage.of>[0][number][]) =>
  /id="to-happened"\s+href="([^"]*)"/.exec(
    PageHtml.of(FirstPage.of(answers, since, clock), { files, zone: 'UTC', asked: {} }),
  )?.[1]

// pages.md, "The page of a project"
describe('the page of a project', () => {
  const days = [{ period: { day: 20_787 }, by: 9, fresh: 3, cameBack: 0.7, threeMonths: null }]

  it('has every number of its text, and each leads to its own address', () => {
    const page = pageWith({ months, days })
    const html = htmlOf(page)

    expect(missingIn(PageText.ofProject(page), html)).toEqual([])
    expect(readOf(html)).toContain('The last message came 2 seconds ago.')
    expect(html).toContain('<h2 id="by-the-month">By the month</h2>')
    expect(html).toContain('<a class="fact" href="/tram/2026-11/three-months">200</a>')
    expect(html).toContain('<a class="fact" href="/tram/2026-11-30/came-back">70 %</a>')
    expect(html).toContain('href="/tram?zone=UTC&amp;as=text"')
    expect(html).toContain(
      '<title>tram is well. 612 visits in 24 hours, the day before 604. Reflex</title>',
    )
  })

  it('has a switch that says whether each problem goes to an agent by itself', () => {
    const whole = wholeOf({})
    const of = (turnedOn: number | null) =>
      htmlOf(
        ProjectPage.of(
          'tram',
          { ...whole, autofix: { ...whole.autofix, since: turnedOn } },
          nothingThere,
          clock,
        ),
      )
    const [off, on] = [of(null), of(now)]

    expect(off).toMatch(/action="\/tram\/autofix">\s*<input type="hidden" name="does" value="on"/)
    expect(off).toContain('aria-checked="false"')
    expect(on).toContain('name="does" value="off"')
    expect(on).toContain('aria-checked="true"')
  })

  it('draws a column for each month, and a band for those who came again', () => {
    const html = htmlOf(pageWith({ months }))

    // The highest is 186 px high, and stands on a foot at 208.
    expect(columnsOf(html, 'new')).toEqual([
      '0.00% 59.2 30 148.8',
      '50.00% 40.6 30 167.4',
      '100.00% 22.0 30 186.0',
    ])
    expect(columnsOf(html, 'before').at(-1)).toBe('100.00% 96.4 30 111.6')
    expect(columnsOf(html, 'row')).toEqual(['100.00% 170.8 30 37.2'])
    expect(columnsOf(html, 'again')).toEqual(['0.00% 200.6 50.00% 7.4', '50.00% 124.3 50.00% 83.7'])
    expect(html).toMatch(/y="171.2" text-anchor="middle"[^>]*>50 %/)
    // Its name and its count stand over a column, but those of the last end where the chart does.
    const placesOf = (words: string) =>
      [...html.matchAll(/<text[^>]*?x="([^"]*)" y="([^"]*)" text-anchor="(\w+)"[^>]*>([^<]*)/g)]
        .filter(([, , , , says]) => says?.trim() === words)
        .map(([, ...place]) => place.slice(0, 3).join(' '))
    expect([placesOf('800'), placesOf('1,000')]).toEqual([['0.00% 52.2 start'], ['100% 15.0 end']])
    expect([placesOf('October'), placesOf('November')]).toEqual([
      ['50.00% 227 start'],
      ['100% 227 end'],
    ])
    // Words that have no room in a band stand over it.
    expect(html).toMatch(/x="25.00%" y="193.6" text-anchor="middle"[^>]*>5 %/)
    expect(html).toContain(
      'role="img" aria-label="In September 800 visitors came, 400 of them new. In October',
    )
  })

  it('says of what the columns are made, but not when they are of one piece', () => {
    const legendOf = (page: ProjectPage) =>
      readOf(/<figcaption>[^]*<\/figcaption>/.exec(htmlOf(page))?.[0] ?? '').trim()
    const alone = months.map((one) => ({ ...one, fresh: null, cameBack: null, threeMonths: null }))
    const unknown = [...months.slice(0, 2), ...alone.slice(2)]

    expect(legendOf(pageWith({ months }))).toBe('third month in a row came before new')
    expect(legendOf(pageWith({ months: unknown }))).toBe(
      'third month in a row came before new all who came',
    )
    expect(htmlOf(pageWith({ months: alone }, 'visits'))).toContain('class="months"')
    expect(legendOf(pageWith({ months: alone }, 'visits'))).toBe('')
  })

  it('has no chart without months to compare, and none that breaks when nobody came', () => {
    const nobody = months.map((one) => ({
      ...one,
      by: 0,
      fresh: 0,
      cameBack: null,
      threeMonths: 0,
    }))

    expect(htmlOf(pageWith({}))).not.toContain('class="months"')
    expect(htmlOf(pageWith({ months: nobody }))).not.toMatch(/NaN|Infinity/)
  })

  it('has its problems as the first page has them, with what can be done open to all', () => {
    const { news } = answer('tram', { new: [problem(9)], waiting: [problem(7)] })
    const page = pageWith({ months }, 'visitors', news ?? {})
    const html = htmlOf(page)

    expect(missingIn(PageText.ofProject(page), html)).toEqual([])
    expect(html).toContain('<h2 id="decide">Decide</h2>')
    expect(html).toContain('<h2 id="only-counted">Only counted</h2>')
    expect(html).toContain('id="tram-9"')
    expect(html).toContain('<h4><a href="/tram/7">')
    expect(html).not.toMatch(/<details\s+open/)
    const brings =
      page.parts[0]?.things[0]?.choices?.flatMap(
        (one, nth) => (nth === 0 ? undefined : one.brief) ?? one.brings ?? [],
      ) ?? []
    expect(brings.length).toBeGreaterThan(1)
    expect(brings.filter((one) => !html.includes(one))).toEqual([])
    // After the last of them Later leads to who uses it.
    expect(html).toMatch(/<a class="later full" href="#usage"[^>]*>/)
    expect(html).toContain('<div id="usage">')
    expect(html.indexOf('id="yours"')).toBeLessThan(html.indexOf('id="look"'))
    // Nobody was away here, so no hours are marked as such.
    expect(html).not.toContain('class="away"')
  })

  it('has every number by itself behind one press', () => {
    const page = ProjectPage.of(
      'harbour',
      {
        ...wholeOf({ users: 'repositories' }, { months }),
        ways: {
          month: november,
          ways: [{ way: 'by hand', repositories: 400, before: 390, folders: 12 }],
        },
      },
      nothingThere,
      clock,
    )
    const html = htmlOf(page)

    expect(missingIn(PageText.ofProject(page), html)).toEqual([])
    for (const at of [
      '2026-11/used/by%20hand',
      '2026-10/used/by%20hand',
      '2026-11/folders/by%20hand',
    ])
      expect(html).toContain(`<a class="fact" href="/harbour/${at}">`)
    expect(namesIn(html)).toEqual([
      'autofix-name',
      'comes-back',
      'by-the-month',
      'repositories-by-way-in',
    ])
    expect(htmlOf(pageWith({}))).not.toContain('class="numbers"')
  })

  it('begins with what people came for, where they visit pages', () => {
    const at = Clock.at(ferry.now, 'UTC')
    const daily = [ferry.event(['visit', 'part', '/news'], ferry.course(0, 7)), ferry.opened]
    const page = ProjectPage.of('ferry', wholeOf({}), ferry.thereWith({ daily }), at)
    const html = htmlOf(page)

    expect(missingIn(PageText.ofProject(page), html)).toEqual([])
    expect(namesIn(html)).toEqual(['autofix-name', 'doings', 'came-for', 'what-changed'])
  })

  it('stands under how it is, how much came and why', () => {
    const vital = {
      counts: 'visitors',
      each: [41, 38, 44, 49],
      lately: { now: 60, before: 40, isWorkedOut: true },
    } as const
    const { pulse } = wholeOf({}).news
    const of = (each: readonly number[], thisWeek: number | null) =>
      htmlOf(
        ProjectPage.of(
          'mona/tram',
          { ...wholeOf({ pulse: { ...pulse, vital: { ...vital, each } } }), thisWeek },
          nothingThere,
          clock,
        ),
      )
    const html = of(vital.each, 87)

    expect(readOf(html)).toMatch(
      /tram\s+Well\s+about 60 visitors in 24 hours\s+,\s+the day before 40 41 on a usual day [^]*Wed 87 this week, each of them once today/,
    )
    expect(html).toContain(
      'aria-label="Wed 41, Thu 38, Fri 44, Sat 49, 87 this week, each of them once"',
    )
    expect(html.match(/class="today" d="M35 32v-32"/g)).toHaveLength(1)
    expect(of([0, 0, 0], null)).not.toMatch(/NaN|Infinity/)
    expect(of([44, 49], null)).not.toContain('class="days"')
  })

  it('leads to what happened, to each event of it and to all', () => {
    const at = Clock.at(ferry.now, 'UTC')
    const drawn = (began: number) =>
      htmlOf(ProjectPage.of('mona/ferry', wholeOf({}), ferry.thereWith({ since: began }), at))
    const html = drawn(ferry.today - 90)

    expect(html).toContain(
      '<a href="/mona/ferry/happened/send/fail/asleep?days=7">The receiver was asleep</a>',
    )
    expect(html).toContain('<i class="shape worse"></i><span class="vh">Got worse: </span>')
    expect(html).toMatch(/<a href="\/mona\/ferry\/happened">All that happens here<\/a\s*>/)
    expect(html).toMatch(/id="to-happened"\s+href="\/mona\/ferry\/happened"/)
    expect(html).not.toContain('to-errors')
    expect(readOf(html)).toContain('was 26')
    expect(drawn(ferry.today)).not.toContain('id="what-changed"')
  })

  it('begins with what is done where that is what it is there for', () => {
    const { pulse } = wholeOf({}).news
    const counts = { group: 'Sending', called: null }
    const lately = { now: 61, before: null, isWorkedOut: false }
    const vital = { counts, each: [122, 61], lately }
    const whole = wholeOf({ pulse: { ...pulse, vital } })
    const crowd = { ...whole, onlyCounted: { all: 20, first: [problem(5)] } }
    const daily = [ferry.event(['visit', 'part', '/news'], ferry.course(0, 7)), ferry.sent]
    const at = Clock.at(ferry.now, 'UTC')
    const html = htmlOf(ProjectPage.of('ferry', crowd, ferry.thereWith({ daily, counts }), at))

    expect(namesIn(html)).toEqual([
      'autofix-name',
      'what-changed',
      'doings',
      'came-for',
      'only-counted',
    ])
    expect(readOf(html)).toContain('19 more are only counted.')
  })

  it('asks in the order of whoever reads it: of a site whether it works, and of a tool what held it up', () => {
    const { news } = answer('ferry', { new: [problem(9)], waiting: [problem(7)] })
    const at = Clock.at(ferry.now, 'UTC')
    const daily = [
      ferry.event(['visit', 'part', '/news'], ferry.course(0, 7)),
      ferry.lost,
      ferry.sent,
    ]
    const there = ferry.thereWith({ since: ferry.today, daily })
    const { pulse } = wholeOf({}).news
    const of = (counts: News['pulse']['vital']['counts']) => {
      const vital = { ...pulse.vital, counts }
      const whole = wholeOf({ ...news, pulse: { ...pulse, vital } }, {}, [problem(5)])
      return htmlOf(ProjectPage.of('ferry', whole, { ...there, counts }, at))
    }
    const [site, tool] = [of('visitors'), of({ group: 'Sending', called: null })]

    expect(namesIn(site)).toEqual([
      'autofix-name',
      'decide',
      'badly',
      'doings',
      'came-for',
      'look',
      'only-counted',
    ])
    expect(namesIn(tool)).toEqual([
      'autofix-name',
      'decide',
      'badly',
      'doings',
      'came-for',
      'look',
      'only-counted',
    ])
    expect(site).toContain('class="grown"')
    expect(tool).toContain('class="grown clocked"')
    expect(site.match(/class="folded"/g)).toHaveLength(1)
    expect(tool.match(/class="folded"/g)).toHaveLength(3)
    expect(readOf(tool)).toContain('Repairs One waiting for an agent.')
  })

  it('shows how fast it is where somebody timed it', () => {
    const at = Clock.at(ferry.now, 'UTC')
    const ranges = [{ events: [ferry.sent.event], upTo: 100 }, { events: [ferry.lost.event] }]
    const timings = [
      { name: 'A door', means: 'It.', unit: 'ms' as const, ranges, good: 100, poor: 300 },
    ]
    const there = ferry.thereWith({ names: { names: [], groups: [], timings } })

    expect(namesIn(htmlOf(ProjectPage.of('ferry', wholeOf({}), there, at)))).toContain('how-fast')
  })

  it('says on which page of a site a problem came', () => {
    const on = { pages: [{ page: '/notes/hook', errors: 1 }] }
    const { news } = answer('tram', { new: [problem(9, on)], waiting: [problem(7, on)] })
    const whole = wholeOf(news ?? {}, {}, [problem(5, on)])
    const read = readOf(htmlOf(ProjectPage.of('tram', whole, nothingThere, clock)))

    expect(read).toMatch(/On Hook problem 9 [^]*On Hook problem 7 [^]*On Hook problem 5\./)
  })

  it('says nowhere whose a problem is, nor twice on which page it came', () => {
    const { news } = answer('tram', { new: [problem(9)], waiting: [problem(7)] })
    const page = ProjectPage.of('tram', wholeOf(news ?? {}), nothingThere, clock)
    const parts = page.parts.map((part) => ({
      ...part,
      things: part.things.map((thing) => ({ ...thing, on: 'Downloads' })),
    }))
    const [alone, placed] = [readOf(htmlOf(page)), readOf(htmlOf({ ...page, parts }))]

    expect(alone).toContain('Decide Downloads run out of disk while they unpack.')
    expect(alone).toContain('Working now Downloads run out of disk while they unpack. It waits')
    expect(placed).not.toContain('On Downloads')
  })

  it('says at its top how long the longest wait was, and for what', () => {
    const page = ProjectPage.of('tram', wholeOf({}), nothingThere, clock)
    const held = {
      name: 'Late',
      longest: 'over 4 hours',
      half: null,
      timed: null,
      before: null,
      whose: null,
    }
    const badly = { rows: [], more: null, heldKnownFrom: null, versions: [], marks: [] }
    const withHeld = (its: HeldUp | null) => htmlOf({ ...page, badly: { ...badly, held: its } })

    expect(readOf(withHeld(held))).toContain('The longest wait was over 4 hours. Late. Autofix')
    expect(
      readOf(
        withHeld({
          ...held,
          half: 'half of them took 2 minutes or less',
          timed: 1200,
          before: 'the day before up to 1 hour',
          whose: 'agents 9 times, people 2 times',
        }),
      ),
    ).toContain(
      'Late : half of them took 2 minutes or less, by 1,200 that were timed. The day before up to 1 hour. Agents 9 times, people 2 times. Autofix',
    )
    expect(withHeld(null)).not.toContain('class="held-up"')
  })

  it('is where the first page leads for what that has no room for', () => {
    const { news } = answer('tram', { new: [1, 2, 3, 4, 5].map((nth) => problem(nth)) })
    const page = FirstPage.of([{ project: 'tram', news }], since, clock)

    expect(PageHtml.of(page, { files, zone: 'UTC', asked: {} })).toContain(
      '<p class="more">1 more needs you at <a href="/tram#decide">tram</a>.</p>',
    )
  })

  it('is one press away from the lane of the project', () => {
    const page = PageHtml.of(FirstPage.of([tram], since, clock), { files, zone: 'UTC', asked: {} })

    expect(page).toContain('<a href="/tram">tram</a>')
  })

  it('has what happened one press away from the first page, of all where there are several', () => {
    expect(wayOf(tram)).toBe('/tram/happened')
    expect(wayOf(tram, { ...tram, project: 'ferry' })).toBe('/_/happened')
    expect(wayOf()).toBeUndefined()
  })
})
