import { FirstPage, PageText } from '@reflex/handover'
import {
  answer,
  clock,
  ferry,
  harbour,
  inHand,
  now,
  problem,
  since,
  tram,
} from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'

const HOUR = 3_600_000

const files = { sentences: '/_/sentences.woff2', mono: '/_/mono.woff2', script: '/_/page.js' }

const night = FirstPage.of([harbour, tram, ferry], since, clock)
const drawn = (page: FirstPage, asked: Record<string, string> = {}) =>
  PageHtml.of(page, { files, asked })

/** What stands on a page for whoever sees it or hears it, but for how the facts are counted. */
const readOf = (page: string): string =>
  page
    .replace(/^[^]*<main[^>]*>/, '')
    .replaceAll(/<p class="how"[^]*?<\/p>/g, '')
    .replaceAll(/<text class="scale"[^]*?<\/text\s*>/g, '')
    .replaceAll(/<[^>]*? aria-label="([^"]*)"[^>]*>/g, ' $1 ')
    .replaceAll(/<[^>]*>/g, ' ')

/** Every number, as in `9,655`, `03:12`, `2.31.0` and `9½`. */
const numbersIn = (text: string): ReadonlySet<string> => new Set(text.match(/\d(?:[\d.,:]*\d)?½?/g))

const missingIn = (text: string, page: string): string[] => [
  ...numbersIn(readOf(page)).difference(numbersIn(text)),
]

// agent-native.md, 3: "It holds when every number on the page is in the text."
describe('the page and its text', () => {
  const text = PageText.of(night)

  it('have the same numbers', () => {
    expect(numbersIn(readOf(drawn(night))).size).toBeGreaterThan(25)
    expect(missingIn(text, drawn(night))).toEqual([])
  })

  it('would be found out if one of them had a number that the other has not', () => {
    expect(missingIn(text, drawn(night).replace('188 errors', '189 errors'))).toEqual(['189'])
    expect(missingIn(text.replace(/## Who used it[^]*/, ''), drawn(night))).toContain('9,655')
  })
})

/** The names of all things, in their order, and whether they are open. */
const thingsOf = (page: string) =>
  [...page.matchAll(/<li class="thing" id="([^"]*)"> *<details( open)?/g)].map(([, name, open]) =>
    open === undefined ? name : `${name}, open`,
  )

const thing = (page: string, name: string): string =>
  new RegExp(`<li class="\\w+" id="${name}">[^]*?</li>`).exec(page)?.[0] ?? ''

// pages.md, "The first page is the handover"
describe('the page', () => {
  it('has what needs a person first, of which only the first is open', () => {
    expect(thingsOf(drawn(night))).toEqual([
      'harbour-51, open',
      'harbour-48',
      'tram-a-picture-that-is-gone',
      'tram-49',
    ])
  })

  it('says how many things need a person in orange, and in its name', () => {
    const page = drawn(night)

    expect(page).toContain('<h1><span class="you">Four things</span> need you.')
    expect(page).toContain(
      '<title>Four things need you. The rest went on without you. Reflex</title>',
    )
  })

  it('has no orange on it when nothing needs anybody', () => {
    const page = drawn(FirstPage.of([ferry], since, clock))

    expect(page).toContain('<h1>Nothing needs you.</h1>')
    expect(page).not.toMatch(/class="[^"]*(?:\byou\b|\bfirst\b)/)
    expect(thingsOf(page)).toEqual([])
  })

  it('opens what has to be checked when there is nothing to decide', () => {
    const back = answer('tram', { back: [problem(1), problem(2)] })

    expect(thingsOf(drawn(FirstPage.of([back], since, clock)))).toEqual(['tram-1, open', 'tram-2'])
  })

  it('names a product that did not answer', () => {
    const page = drawn(FirstPage.of([{ product: 'harbour', news: null }], since, clock))

    expect(page).toContain('Harbour did not answer, so nothing of it is counted here.')
  })

  it('says how many more there are than it shows', () => {
    const crowd = answer('harbour', { new: [1, 2, 3, 4, 5].map((nth) => problem(nth)) })

    expect(drawn(FirstPage.of([crowd], since, clock))).toContain('1 more needs you.')
  })

  it('asks for the same page with what was asked for before, but for the moment', () => {
    const page = drawn(night, { zone: 'UTC', since: 'x' })

    expect(page).toContain('href="/?zone=UTC&amp;since=2026-12-19T08%3A40%3A00.000Z"')
    expect(page).toContain('href="/?zone=UTC&amp;since=x&amp;as=text"')
  })

  it('has room for all that it can hold in 50 KB', () => {
    const full = Array.from({ length: 24 }, (_, hour) => 1 + (hour % 7))
    const crowded = (nth: number) =>
      problem(nth, {
        rate: { errors: 900, during: HOUR },
        hours: { from: now - 23.67 * HOUR, came: full, missed: full },
        task: null,
      })
    const four = [1, 2, 3, 4].map(crowded)
    const products = Array.from({ length: 12 }, (_, nth) =>
      answer(`product-${nth}`, { new: four, back: four, 'in hand': four }),
    )
    const page = drawn(FirstPage.of(products, since, clock))

    expect(thingsOf(page)).toHaveLength(6)
    expect(new TextEncoder().encode(page).length).toBeLessThan(50 * 1024)
  })
})

// parts.md, "A thing to decide"
describe('a thing', () => {
  it('says what happens without this person before it offers a choice', () => {
    const [, open = ''] = thing(drawn(night), 'harbour-51').split('class="body"')
    const inOrder = ['class="words"', '188 errors', 'Without you', 'Let an agent']

    expect(inOrder.map((one) => open.indexOf(one))).toEqual(
      inOrder.map((one) => open.indexOf(one)).toSorted((one, other) => one - other),
    )
    expect(open).toContain('<span class="blank"><span class="vh">blank, </span>archive</span>')
  })

  it('asks the door for each choice by a form, and fills only the first', () => {
    const open = thing(drawn(night), 'harbour-51')

    expect(open.match(/<form method="post" action="\/harbour\/51">/g)).toHaveLength(2)
    expect(open).toContain('<input type="hidden" name="does" value="only count" />')
    expect(open.match(/class="choice first"/g)).toHaveLength(1)
  })

  it('shows what an agent asks, which of its choices it would make, and a way to wait', () => {
    const asking = thing(drawn(night), 'harbour-48')

    expect(asking).toMatch(/<q>Wait and try again, or download[^<]*<\/q>/)
    expect(asking).toContain('said by mender-1, 07:52')
    expect(asking.match(/what the agent would do/g)).toHaveLength(1)
    expect(asking).toMatch(/<a class="later" href="#tram-a-picture-that-is-gone"\s*>Later</)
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
        [answer('harbour', { new: [problem(1, { sentence: { words, owner: 'product' } })] })],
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
  it('can be pressed to be told how it was counted', () => {
    const page = drawn(night)
    const asked = [...page.matchAll(/popovertarget="([^"]*)"/g)].map(([, name]) => name)

    expect(new Set(asked).size).toBeGreaterThan(5)
    for (const name of asked)
      expect(page).toMatch(new RegExp(`<p class="how" id="${name}" popover`))
  })

  it('is no button inside of what is pressed as a whole', () => {
    const summaries = drawn(night).match(/<summary>[^]*?<\/summary>/g) ?? []

    expect(summaries).toHaveLength(4)
    for (const summary of summaries) expect(summary).not.toContain('<button')
  })
})
