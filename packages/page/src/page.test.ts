import {
  FactPage,
  FirstPage,
  PageText,
  Wording,
  type Chart,
  type RoundsLine,
  type Thing,
} from '@reflex/handover'
import {
  answer,
  askedWhys,
  clock,
  factNow,
  ferry,
  harbour,
  rateOf,
  inHand,
  now,
  problem,
  since,
  tram,
  why,
  whys,
} from '@reflex/handover/night'
import type { WhyInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { lettersOf, missingIn, numbersIn, readOf } from './read-page.ts'

const HOUR = 3_600_000

const files = {
  sentences: '/_/sentences.woff2',
  mono: '/_/mono.woff2',
  script: '/_/page.js',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}

const night = FirstPage.of([harbour, tram, ferry], since, clock)
const drawn = (page: FirstPage, asked: Record<string, string> = {}) =>
  PageHtml.of(page, { files, zone: 'UTC', asked })

const wondering = FirstPage.of([answer('harbour', {}, { whys: askedWhys })], since, clock)

/** The page of a fact at which somebody asked this. */
const factOf = (asked: Extract<WhyInNews, { readonly measured: null }>) =>
  FactPage.of('harbour', factNow(asked.fact, { value: asked.value, why: asked }), clock)

const drawnOf = (asked: Parameters<typeof factOf>[0]) =>
  PageHtml.ofFact(factOf(asked), { files, zone: 'UTC', asked: {} })

// agent-native.md, 3: "It holds when every number on the page is in the text."
describe('the page and its text', () => {
  const text = PageText.of(night)

  it('have the same numbers', () => {
    expect(numbersIn(readOf(drawn(night))).size).toBeGreaterThan(20)
    expect(missingIn(text, drawn(night))).toEqual([])
  })

  it.each([
    ['a night', night],
    ['whys', wondering],
  ])('have the same sentences: %s', (_, page) => {
    const read = lettersOf(readOf(drawn(page)))
    const sentences = page.parts.flatMap(({ things, more }) => [
      ...things.flatMap(({ project, number, says, about, stands, counted, withoutYou, said }) => [
        number === undefined ? project : `${project} problem ${number}`,
        ...[says, about, stands, counted, withoutYou].map((one) => Wording.text(one ?? [])),
        said ? `${said.words} said by ${said.by}, ${said.at}` : '',
      ]),
      Wording.text(more ?? []),
    ])

    expect(sentences.length).toBeGreaterThan(20)
    for (const sentence of sentences) expect(read).toContain(lettersOf(sentence))
  })

  it('have the same sentences at a fact', () => {
    const { says, about, how, stands } = factOf(whys.waiting)
    const read = readOf(drawnOf(whys.waiting))

    for (const said of [Wording.text(says), Wording.text(about), how, Wording.text(stands ?? [])])
      expect(read).toContain(said)
  })

  it('would be found out if one of them had a number that the other has not', () => {
    expect(missingIn(text, drawn(night).replace('188 errors', '189 errors'))).toEqual(['189'])
    expect(missingIn(text.replace(/## Projects[^]*/, ''), drawn(night))).toContain('9,655')
  })
})

/** The names of all things to do, in their order, with how much each of them says. */
const thingsOf = (page: string) =>
  [...page.matchAll(/<li\s+class="thing is-([\w-]+)"\s+id="([^"]*)"/g)].map(
    ([, looks, name]) => `${name}, ${looks}`,
  )

const thing = (page: string, name: string): string =>
  new RegExp(`<li\\s+class="[\\w -]+"\\s+id="${name}"[^>]*>[^]*?</li>`).exec(page)?.[0] ?? ''

// pages.md, "The first page is the handover"
describe('the page', () => {
  it('has one decision in full, the others small, and one line of what can wait', () => {
    expect(thingsOf(drawn(night))).toEqual([
      'harbour-51, in-full',
      'tram-49, small',
      'harbour-48, small',
      'tram-a-picture-that-is-gone, one-line',
    ])
  })

  it('names the agent that looks into what can wait, and else says that nobody does', () => {
    const quiet = [1, 2].map((number) => problem(number, { rate: rateOf(1, 9 * HOUR) }))
    const fact = { problem: 1, name: 'errors' } as const
    const looking = why(fact, 6, [{ does: 'take', agent: 'finder-1' }])
    const inHands = { ...askedWhys, 'in hand': { all: 1, first: [looking] } }

    const readAt = (more: Parameters<typeof answer>[2]) =>
      readOf(drawn(FirstPage.of([answer('harbour', { new: quiet }, more)], since, clock)))

    expect(readAt({})).toContain('Can wait Nobody works on any of these.')
    const page = readAt({ whys: inHands })
    expect(page).toContain('Can wait Nobody works on the other.')
    expect(page).toContain('finder-1 looks into it.')
  })

  it('says how many things need a person in orange, and in its name', () => {
    const page = drawn(night)

    expect(page).toContain(
      '<h1>harbour and tram are failing. <a class="you" href="#yours">Three things</a> need you.</h1>',
    )
    expect(page).toContain(
      '<title>harbour and tram are failing. Three things need you. Reflex</title>',
    )
  })

  it('leads to the page of each problem', () => {
    const page = drawn(night)

    expect(page).toContain('<a href="/harbour/42">The licence file is written again.</a>')
    expect(page).toContain('<a class="more-of" href="/harbour/51">More about it</a>')
    expect(page).not.toContain('href="/tram/trust"')
    expect(drawn(wondering)).toContain('<a class="id" href="/harbour/51">problem 51</a>')
  })

  it('has no orange on it when nothing needs anybody', () => {
    const page = drawn(FirstPage.of([ferry], since, clock))

    expect(page).toContain('<h1>All is well. Nothing needs you.</h1>')
    expect(page).not.toMatch(/class="[^"]*(?:\byou\b|\bfirst\b)/)
    expect(thingsOf(page)).toEqual([])
  })

  it('has nothing in full, and nothing that needs anybody, where all of it can wait', () => {
    const once = answer('tram', { back: [problem(1, { rate: rateOf(1, 20 * HOUR, 19 * HOUR) })] })
    const page = drawn(FirstPage.of([once], since, clock))

    expect(thingsOf(page)).toEqual(['tram-1, one-line'])
    expect(page).toContain('Nothing needs you now.')
    expect(page).not.toContain('id="yours"')
  })

  it('says of a project that it told nearly all that it may', () => {
    const messages = { month: 2026 * 12 + 11, came: 900, refused: 0, nearest: 900 }
    const near = { ...answer('tram', {}, { messages }), most: 1000 }

    expect(drawn(FirstPage.of([near], since, clock))).toContain(
      'tram sent 900 of the 1,000 messages',
    )
  })

  it('says how many more there are than it shows', () => {
    const crowd = answer('harbour', { new: [1, 2, 3, 4, 5].map((nth) => problem(nth)) })

    expect(drawn(FirstPage.of([crowd], since, clock))).toContain('1 more needs you at')
  })

  it('asks for the same page with what was asked for before, but for the moment', () => {
    const page = drawn(night, { zone: 'UTC', since: 'x' })

    expect(page).toContain('href="/?zone=UTC&amp;since=2026-12-19T08%3A40%3A00.000Z"')
    expect(page).toContain('href="/?zone=UTC&amp;since=x&amp;as=text"')
    // Only who set it back has something to go back to.
    expect(page).toMatch(/href="\/\?zone=UTC"\s*>Since you last looked</)
    expect(drawn(night, { zone: 'UTC' })).not.toContain('Since you last looked')
  })

  it('has room for all that it can hold in 64 KB', () => {
    const full = Array.from({ length: 24 }, (_, hour) => 1 + (hour % 7))
    const crowded = (nth: number) =>
      problem(nth, {
        rate: { errors: 900, during: HOUR, silentFor: 0, goesOn: true },
        hours: { from: now - 23.67 * HOUR, came: full, missed: full },
        task: null,
      })
    const four = [1, 2, 3, 4].map(crowded)
    const projects = Array.from({ length: 12 }, (_, nth) =>
      answer(`project-${nth}`, { new: four, back: four, 'in hand': four }),
    )
    const page = drawn(FirstPage.of(projects, since, clock))

    expect(thingsOf(page)).toHaveLength(4)
    expect(new TextEncoder().encode(page).length).toBeLessThan(64 * 1024)
  })
})

// parts.md, "A thing to decide"
describe('a thing', () => {
  it('says how bad it is before it offers a choice, and what comes of each', () => {
    const whole = thing(drawn(night), 'harbour-51')
    const inOrder = [
      'Downloads run',
      'class="words"',
      '188 errors',
      'Let an agent',
      'Best, for it goes on. The next agent',
      'Nobody repairs or asks again.',
      'Later',
      'It stays here until you choose.',
    ]
    const places = inOrder.map((one) => whole.indexOf(one))

    expect(places).not.toContain(-1)
    expect(places).toEqual(places.toSorted((one, other) => one - other))
    expect(whole).toContain('<span class="blank"><span class="vh">blank, </span>archive</span>')
  })

  it('says what comes of each beside it where several stand under each other', () => {
    const small = thing(drawn(night), 'tram-49')

    expect(small).toMatch(/<b>Best: let an agent repair it, for it goes on\.<\/b>/)
    expect(small).toMatch(/aria-describedby="tram-49-2"[^]*id="tram-49-2"\s*>\s*It stays broken/)
    expect(small).not.toContain('class="choice first')
  })

  it('asks the door for each choice by a form, and fills only the first', () => {
    const open = thing(drawn(night), 'harbour-51')

    expect(open.match(/<form method="post" action="\/harbour\/51">/g)).toHaveLength(2)
    expect(open).toContain('<input type="hidden" name="does" value="only count" />')
    expect(open.match(/class="choice first full"/g)).toHaveLength(1)
  })

  it('shows what an agent asks, which of its choices it would make, and a way to wait', () => {
    const asking = thing(drawn(night), 'harbour-48')

    expect(asking).toMatch(/<q>Wait and try again, or download[^<]*<\/q>/)
    expect(asking).toContain('said by mender-1, 07:52')
    expect(asking.match(/what the agent would do/g)).toHaveLength(1)
    expect(asking).toMatch(/<a class="later" href="#tram-a-picture-that-is-gone"[^>]*>Later</)
  })

  it('shows the repairs that held, for a kind that asks for trust', () => {
    const trust = thing(drawn(night), 'tram-a-picture-that-is-gone')

    expect(trust.match(/class="mark good"/g)).toHaveLength(5)
    expect(trust.match(/class="mark you"/g)).toHaveLength(1)
    expect(trust).toContain('<input type="hidden" name="kind" value="a picture that is gone" />')
    expect(trust).toContain('action="/tram/trust"')
  })

  it('shows a blank as a box also where its known words are all that it is called by', () => {
    const [, heading = ''] = /<h3>([^]*?)<\/h3>/.exec(thing(drawn(night), 'harbour-48')) ?? []

    expect(heading).toContain('<span class="blank"><span class="vh">blank, </span>registry</span>')
  })

  it('has a red ring when its repair did not hold', () => {
    expect(thing(drawn(night), 'tram-49')).toContain('class="mark bad"')
  })

  it('is one line when it goes on without anybody, with a way back where there is one', () => {
    const waiting = answer('harbour', {
      waiting: [
        problem(7, {
          standing: { state: 'waiting' },
          task: { asks: 'repair', state: 'waiting', since: now },
        }),
      ],
      'in hand': [problem(8, { standing: { state: 'in hand' }, task: inHand() })],
    })
    const page = drawn(FirstPage.of([waiting], since, clock))

    expect(thing(page, 'harbour-7')).toMatch(/<button class="choice"\s*>Take it back</)
    expect(thing(page, 'harbour-8')).not.toContain('<button class="choice')
  })

  it('shows words of a stranger as words', () => {
    const words = '<script>alert(1)</script>'
    const page = drawn(
      FirstPage.of(
        [answer('harbour', { new: [problem(1, { sentence: { words, owner: 'project' } })] })],
        since,
        clock,
      ),
    )

    expect(page).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(page).not.toContain('<script>')
  })
})

// parts.md, "A fact"
describe('a fact', () => {
  it('leads to its own address, where somebody can ask why', () => {
    const page = drawn(night)

    expect(page).toContain('<a class="fact" href="/harbour/51/errors">188 errors</a>')
    expect(page).toContain('<a class="fact" href="/tram/49/errors">6 errors</a>')
  })

  it('says in place how it was counted when nobody can ask after it', () => {
    const page = drawn(night)
    const pressed = [...page.matchAll(/popovertarget="([^"]*)"/g)].map(([, name]) => name)

    expect(pressed).toEqual(['how-proven', 'how-failed'])
    for (const name of pressed)
      expect(page).toMatch(new RegExp(`<p class="sheet" id="${name}" popover`))
  })

  it('is no button inside of what is pressed as a whole', () => {
    const summaries = drawn(night).match(/<summary>[^]*?<\/summary>/g) ?? []

    expect(summaries).toHaveLength(4)
    for (const summary of summaries) expect(summary).not.toMatch(/<button|<a /)
  })

  it('has what was done beside it, once an agent had it', () => {
    const did = { does: 'answer', agent: 'finder-1', words: 'In 1.0.3.\n\nNot before.' } as const
    const fact = factNow({ problem: 51, name: 'versions' }, { history: [{ at: since, did }] })
    const html = PageHtml.ofFact(FactPage.of('harbour', fact, clock), {
      files,
      zone: 'UTC',
      asked: {},
    })

    expect(html).toMatch(/<h2>What was done<\/h2>/)
    expect(html).toContain('<p>finder-1 answered.</p>')
    expect(html).toContain('<q>In 1.0.3.\n\nNot before.</q>')
    expect(drawnOf(whys.waiting)).not.toContain('What was done')
  })

  it('has a page of its own, which says and offers all that its text does', () => {
    const fact = factOf(whys.answered)
    const html = PageHtml.ofFact(fact, { files, zone: 'UTC', asked: { zone: 'UTC' } })

    expect(html).toContain('<title>Why from 3 versions? harbour. Reflex</title>')
    expect(html).toContain('href="/harbour/51/versions?zone=UTC&amp;as=text"')
    expect(readOf(html)).toContain(
      'harbour problem 51. Downloads run out of disk while they unpack.',
    )
    // What somebody asked for comes first, and its first sentence largest.
    expect(html).toMatch(
      /<p class="gist"><q>The cache grew by 2 GB in 1\.0\.3\.<\/q><\/p>\s*<p><q>It is never/,
    )
    expect(html.indexOf('The cache grew')).toBeLessThan(html.indexOf('How it is counted'))
    expect(html).toMatch(/<a href="\/harbour\/51["?]/)
    expect(html).toMatch(
      /<form method="post" action="\/harbour\/51\/versions">\s*<input type="hidden" name="does" value="why" \/>/,
    )
    for (const number of PageText.ofFact(fact).match(/\d[\d:.]*/g) ?? [])
      expect(html).toContain(number)
  })

  it('fills what the agent would do in orange, only while it waits for a choice', () => {
    expect(drawnOf(whys.asking)).toMatch(/<button class="choice"\s*>Yes</)
    expect(drawnOf(whys.asking)).toMatch(/<button class="choice first"\s*>No</)
    expect(readOf(drawnOf(whys.asking))).toMatch(/Why did 95 % come back in November\?\s+harbour\./)
    expect(drawnOf(whys.waiting)).toMatch(/<button class="choice"\s*>Take it back</)
  })

  it('says an answer whole where its first sentence is too long for a glance, or none', () => {
    const { answered } = whys
    if (answered.task.state !== 'answered') throw new Error('it is not answered')
    const { task } = answered
    const drawnAs = (words: string) => drawnOf({ ...answered, task: { ...task, answer: words } })
    const long = `${'It grew and '.repeat(20)}stopped. It is over.`

    expect(drawnAs(long)).toContain(`<p><q>${long}</q></p>`)
    expect(drawnAs('the cache')).toContain('<p><q>the cache</q></p>')
    expect(drawnAs('It is full.')).toMatch(/<q>It is full\.<\/q><\/p>\s*<\/blockquote>/)
    expect(drawnAs(long)).not.toContain('class="gist"')
  })

  it('says how it is counted first where nobody asked why', () => {
    const page = FactPage.of('harbour', factNow({ problem: 51, name: 'errors' }), clock)
    const left = { ...page, left: [{ is: 'words', text: 'You left it at 9 a day.' } as const] }
    expect(PageHtml.ofFact(left, { files, zone: 'UTC', asked: {} })).toContain(
      '<p class="gist">You left it at 9 a day.</p>',
    )
    const html = PageHtml.ofFact(page, { files, zone: 'UTC', asked: {} })

    expect(html).toContain('<title>188 errors. harbour. Reflex</title>')
    expect(html).not.toContain('How it is counted')
    expect(html).toContain('<p>Counted from the first error on.')
  })

  it('offers nothing where nothing can be done', () => {
    const { task } = whys.inHand
    if (task.state !== 'in hand') throw new Error('it is not in hand')
    const alive = { ...whys.inHand, task: { ...task, lastSign: now } }

    expect(drawnOf(alive)).not.toContain('class="choices"')
  })
})

// parts.md, "A why"
describe('a why on the first page', () => {
  const page = drawn(wondering)

  it('has a place, a fact and choices of its own beside those of its problem', () => {
    expect(page).toContain('id="harbour-51-versions"')
    expect(page).toContain('Why from <a class="fact" href="/harbour/51/versions">3 versions</a>?')
    expect(page).toContain('action="/harbour/51/errors"')
    expect(page).toContain('action="/harbour/2026-11/came-back"')
    expect(page).toContain('id="harbour-2026-11-came-back"')
  })

  it('says what it is about, also while its agent asks something', () => {
    const asking = { ...whys.asking, fact: whys.waiting.fact, about: whys.waiting.about }
    const all = { ...askedWhys, asking: { all: 1, first: [asking] } }
    const html = drawn(FirstPage.of([answer('harbour', {}, { whys: all })], since, clock))

    expect(html).toContain('<p class="quiet">Downloads run out of disk while they unpack.</p>')
  })

  it('tells who gave the answer', () => {
    expect(readOf(page)).toContain('It is never emptied. said by finder-1, 07:40')
  })
})

const LINE: RoundsLine = {
  dots: [],
  middles: [],
  budgets: [],
  budget: null,
  began: null,
  ends: ['Monday', 'today'],
  isInTimes: false,
  says: 'Over its budget in none of 9 rounds.',
}

const CHART: Chart = {
  from: now - 23 * HOUR,
  begins: '10:00',
  came: Array.from({ length: 24 }, () => 1),
  missed: Array.from({ length: 24 }, () => 0),
  marks: [],
  says: [],
}

describe('a thing that goes on', () => {
  it('has its errors by the hour beside it, but for one that is measured', () => {
    const [one] = night.parts.flatMap((part) => part.things)
    if (one === undefined) throw new Error('nothing is there')
    const things = [{ ...one, chart: CHART }]
    const measured = [{ ...one, line: LINE }]
    const page = (its: readonly Thing[]) =>
      drawn({ ...night, parts: [{ name: 'Only counted', works: null, things: its, more: null }] })

    expect(page(things)).toContain('dots tiny')
    expect(page(measured)).not.toContain('dots tiny')
    expect(page(measured)).toContain('class="rounds')
  })
})
