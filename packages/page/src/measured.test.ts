import {
  Clock,
  FirstPage,
  MeasuredPage,
  MeasurementPage,
  PageText,
  ProblemPage,
} from '@reflex/handover'
import { now } from '@reflex/handover/night'
import { dragging, measuring, nights, roundOf, type Nightly } from '@reflex/handover/rounds'
import type { Round } from '@reflex/measuring'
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
const clock = Clock.at(now, 'UTC')

const UNDER = { under: 50 }
const over: Nightly = { values: [...nights(9, UNDER), 73, 75, 71] }
const within: Nightly = { name: 'Line map', values: nights(9, UNDER) }
const often: Nightly = {
  group: 'Opening',
  name: 'The map',
  budget: { atMost: 3000 },
  values: Array.from({ length: 20 }, (_, nth) => (nth % 5 === 1 ? 3300 : 2500)),
}
const once = (group: string): Nightly => ({ group, values: [...nights(20, 40), 57] })

type Kept = ReturnType<typeof measuring>

const pageIn = (kept: Kept) => {
  const page = MeasuredPage.of('mona/tram', kept.measured.all(now), clock)
  return { html: PageHtml.ofMeasured(page, setting), text: PageText.ofMeasured(page) }
}

const pageOf = (...all: readonly Nightly[]) => pageIn(measuring(all))

const oneIn = (kept: Kept, path = 'moving-a-stop-city-map-whole') => {
  const found = kept.measured.one(path, now)
  if (found === null) throw new Error('it is not there')
  const page = MeasurementPage.of('mona/tram', found, clock)
  return { html: PageHtml.ofMeasurement(page, setting), text: PageText.ofMeasurement(page) }
}

const oneOf = (its: Nightly, more: readonly Round[] = [], beside: readonly Nightly[] = []) => {
  const kept = measuring([its, ...beside])
  kept.takeRounds(more, now)
  return oneIn(kept)
}

const problemIn = (kept: Kept) => {
  const problem = kept.whole(1, now)
  if (problem === null) throw new Error('there is no such problem')
  const page = ProblemPage.of('mona/tram', problem, clock)
  return { html: PageHtml.ofProblem(page, setting), text: PageText.ofProblem(page) }
}

const firstIn = (kept: Kept): string => {
  const since = now - 86_400_000
  const news = kept.news(since, now, 9)
  const page = FirstPage.of([{ project: 'mona/tram', most: 9, news }], since, clock)
  return PageHtml.of(page, setting)
}

const partOf = (html: string, id: string): string =>
  html.match(new RegExp(`<h2 id="${id}"[^]*?</section>`))?.[0] ?? ''
const mainOf = (html: string): string => html.replace(/^[^]*<main/, '')
const countOf = (html: string, what: RegExp): number => [...mainOf(html).matchAll(what)].length
const largeOf = (html: string): string =>
  /<svg class="large"[^]*?<p class="ends">/.exec(html)?.[0] ?? ''
const dotsOf = (html: string, of: string): string | undefined =>
  new RegExp(`<path class="${of}" d="([^"]*)"`).exec(largeOf(html))?.[1]

// docs/specs/015-measurements/measurements.md, "What is measured"
describe('the page of what is measured', () => {
  it('has no number that its text does not have', () => {
    const { html, text } = pageOf(over, within, once('Opening'))

    expect(missingIn(text, html)).toEqual([])
    expect(readOf(html)).toContain('Moving a stop is slow.')
  })

  it('begins with what somebody notices, and says of which rounds its number is', () => {
    const { html } = pageOf(over, within)

    expect(readOf(html)).toContain('Moving a stop is slow. It takes 1.5 times its budget.')
    expect(html).toMatch(
      /<p class="much bad">\s*<b>73<small> ms<\/small><\/b\s*><span>1.5 times its budget<br \/>the middle of 3 rounds/,
    )
    // Its line says how it went, so nothing else has to.
    expect(html).not.toContain('<div class="ruler"')
  })

  it('has what somebody decides, with its choices there and what comes of them', () => {
    const { html } = pageOf(over, { ...over, group: 'Zooming' }, often)
    const decide = partOf(html, 'can-wait')

    expect(countOf(decide, /<li class="thing-of/g)).toBe(3)
    // Nothing of it goes on, so all of it can wait, and no button of it is bright.
    expect(html).not.toContain('class="yours"')
    expect(countOf(html, /class="choice full"/g)).toBeGreaterThan(3)
    expect(html).not.toContain('class="choice first')
    expect(decide).toContain('action="/mona/tram/1"')
    expect(decide).toContain('action="/mona/tram/measured/opening-the-map"')
    expect(readOf(decide)).toContain('problem 2')
    expect(readOf(decide)).toContain(
      'Let an agent repair it. Best, for it is over in most of its rounds. An agent looks for it',
    )
    expect(readOf(decide)).toContain('Only count it. Nobody repairs it, and Reflex')
    expect(readOf(decide)).toContain('Later. It stays over its budget. It stands here')
    expect(readOf(decide)).toContain('An agent sets the budget to 3,300 ms')
    // Later leads to the next one, and at last to all that is measured.
    expect(decide).toContain('href="#problem-2"')
    expect(decide).toContain('href="#measured-opening-the-map"')
    // Each has its rounds, and the first says what a dot means.
    expect(countOf(decide, /class="large"/g)).toBe(3)
    expect(countOf(decide, /class="key"/g)).toBe(1)
  })

  it('has what agents do and what can wait apart from that, in this order', () => {
    const kept = measuring([over, { ...over, group: 'Zooming' }, once('Panning')])
    kept.decide(1, 'repair', now)
    const { html, text } = pageIn(kept)

    expect([...html.matchAll(/<h2 id="([^"]+)"/g)].map(([, id]) => id)).toEqual([
      'can-wait',
      'in-hand',
      'leave',
    ])
    expect(partOf(html, 'leave')).not.toContain('<form')
    expect(text).toContain('## Agents are on it\n\n- mona/tram/1, waiting: ')
  })

  it('has each that is well with how near it is to its budget', () => {
    const { html } = pageOf(
      { ...within, values: nights(9, 40) },
      { ...within, group: 'Zooming' },
      { ...within, group: 'Panning', budget: null },
    )

    const well = partOf(html, 'well')
    expect(readOf(well)).toMatch(/Three are fast enough Moving a stop[^Z]*40 of 50 ms Zooming/)
    expect(well).toContain('<path class="far" d="M0 20H80" />')
    const nine = Array.from({ length: 9 }, (_, nth) => ({ ...within, group: `Map ${nth}` }))
    expect(readOf(partOf(pageOf(...nine).html, 'well'))).toContain('and 1 more')
    expect(html).toMatch(/<details class="fold" id="all-measured" >\s*<summary>All 3 measurements/)
  })

  it('says how to measure it again: at the top once it is old, or else at the foot', () => {
    const many = Array.from({ length: 5 }, (_, nth) => ({
      ...within,
      name: `Map ${nth}`,
      how: `yarn m ${nth}`,
    }))
    const kept = measuring(many)
    const later = now + 30 * 86_400_000
    const page = MeasuredPage.of('mona/tram', kept.measured.all(later), Clock.at(later, 'UTC'))
    const old = PageHtml.ofMeasured(page, setting)

    expect(old).toContain('<div class="measured old">')
    expect(readOf(old)).toContain('yarn m 2 and 2 more, each beside its measurement.')
    expect(countOf(old, /yarn m 0/g)).toBe(1)
    expect(pageOf(within).html).toMatch(/How it is measured<[^]*yarn measure:map/)
    expect(pageOf({ ...within, how: null }).html).not.toContain('An agent measures it again')
  })

  it('says what went better without anybody asking', () => {
    const { html } = pageOf({ ...within, values: [...nights(8, 45), ...nights(6, 20)] })

    expect(readOf(html)).toContain('Moving a stop, Line map 20 ms, was 45 ms, of 50 ms')
  })

  it('has what an agent said of what somebody asked', () => {
    const kept = measuring([often])
    kept.decideMeasured('opening-the-map', 'budget', now)
    kept.actOnWhy(
      { measurement: 'opening-the-map', name: 'measured' },
      { does: 'take', agent: 'Ada' },
      now,
    )
    const { html } = pageIn(kept)

    expect(partOf(html, 'in-hand')).toContain('Asked to')
  })

  it('says where the work of an agent stands, and what it asks', () => {
    const kept = measuring([over])
    kept.decide(1, 'repair', now)
    expect(readOf(pageIn(kept).html)).toMatch(/waits for an agent/)

    kept.act(1, { does: 'take', agent: 'hubot' }, now)
    expect(readOf(pageIn(kept).html)).toContain('An agent has worked on it')
    const question = { words: 'Which map?', choices: ['The city map', 'All'], pick: 0 }
    kept.act(1, { does: 'ask', agent: 'hubot', question }, now)
    expect(readOf(partOf(pageIn(kept).html, 'decide'))).toContain('Which map?')
  })

  it('says of one when it was measured, where the last round had not', () => {
    const { html, text } = pageOf(within, { ...within, name: 'Tunnels', values: [40, null] })

    expect(html).toContain('<small>measured yesterday, 03:40</small>')
    expect(text).toContain('40 of 50 ms, fast enough, measured yesterday, 03:40\n')
  })

  it('has the words for an agent that sends the first round, and nothing else, before that', () => {
    const { html } = pageOf()

    expect(html).toContain(': reflex measured mona/tram round.json\n')
    expect(html.match(/<h2/g)).toHaveLength(1)
  })
})

// docs/specs/015-measurements/measurements.md, "One measurement"
describe('the page of one measurement', () => {
  const mine = roundOf(1, [{ ...dragging, measured: { is: 44 } }], {
    isPushed: false,
    by: 'hand',
    at: now - 28 * 3_600_000,
    speed: null,
    link: null,
  })

  it('has no number that its text does not have', () => {
    const { html, text } = oneOf(over, [mine], [within])

    expect(missingIn(text, html)).toEqual([])
    expect(readOf(html)).toContain(
      'Moving a stop is slow. City map, whole. The longest the page stands still',
    )
    expect(readOf(html)).toContain('measures it again with yarn measure:map')
    expect(readOf(html)).toContain('under 50 ms since 15 December 73 ms since 24 December')
    expect(readOf(html)).toContain(
      'repairs it. 5 rounds in a row within its budget prove it mended. Only count it',
    )
    expect(html).toContain('<a href="/mona/tram/measured/moving-a-stop-line-map"')
    expect(html).toContain('id="to-do" data-state="needs a person"')
  })

  it('shows how near it is on a ruler that ends at twice the budget, and a bound as one', () => {
    const { html } = oneOf(over)
    expect(html).toContain('<path class="beyond" d="M100 13H146" />')
    expect(html).toContain('<p>its budget is 50 ms</p>')

    expect(oneOf({ values: [...nights(9, 40), 730, 750, 710] }).html).toContain('M100 13H200')
    const near = { budget: { atMost: 100 }, values: [...nights(9, 20), ...nights(5, UNDER)] }
    expect(oneOf(near).html).toContain('<path class="at-most" d="M0 13H50" />')
    expect(
      oneOf({ ...within, name: over.name ?? 'City map, whole', budget: null }).html,
    ).not.toContain('<div class="ruler"')
  })

  it('says what a dot is, also where nobody said what is allowed or how much it was', () => {
    const free = { ...dragging, budget: null }
    const own = { ...mine, measurements: [{ ...free, measured: { is: 44 } }] }
    expect(readOf(oneOf({ values: [30, UNDER], budget: null }, [own]).html)).toMatch(
      /not pushed a round the middle of them/,
    )
    const { html } = oneOf({ values: [30, { under: 90 }, { over: 40 }] })
    expect(readOf(html)).toMatch(/within it more than that, .* less than that, and nobody knows/)
  })

  it('has a line on which each kind of round looks otherwise, and no line joins them', () => {
    const { html } = oneOf({ values: [UNDER, 40, 73, 75, 71] }, [mine])

    expect(html).toContain('role="img" aria-label="over its budget in 3 of 5 rounds"')
    expect(dotsOf(html, 'under')).toMatch(/^M83 \d+h0$/)
    expect(dotsOf(html, 'in')).toMatch(/^M250 \d+h0$/)
    expect(dotsOf(html, 'over')).toMatch(/^(M\d+ \d+h0){3}$/)
    expect(dotsOf(html, 'apart')).toBe(dotsOf(html, 'hole'))
    expect(dotsOf(html, 'began')).toBe('M333 0V100')
    expect(readOf(html)).toMatch(/not pushed over its budget within it the middle of them/)
  })

  it('has each round behind a press, with its link, its commit and its machine', () => {
    const { html } = oneOf({ values: [...nights(9, 40), 73] }, [mine])

    expect(html).toContain('<summary>Each round, and how it is measured</summary>')
    expect(html).toContain('<a href="https://github.com/mona/tram/actions/runs/1000">03:40</a>')
    expect(html).toMatch(/<code>03e9aab<\/code\s*><small>not pushed<\/small>/)
    expect(html).toMatch(/<b class="bad">73 ms<span class="vh">, over<\/span><\/b\s*>/)
  })

  it('draws all rounds since the first one, with smaller dots for many', () => {
    const { html } = oneOf({ values: nights(70, 40) })

    expect(html).toContain('class="rounds crowded"')
    expect(countOf(html, /class="large"/g)).toBe(1)
    expect(readOf(html)).toContain('38 rounds came before those.')
  })

  it('counts upwards in times where one was over five times its budget, with nought at the foot', () => {
    const { html } = oneOf({ values: [0, 25, 50, 1000] })

    expect(readOf(html)).toContain('Upwards it counts in times')
    const downs = [...(dotsOf(html, 'in') ?? '').matchAll(/ (\d+)h/g)].map(([, down]) =>
      Number(down),
    )
    const [none, half, whole] = downs
    expect([none, Number(half) - Number(whole)]).toEqual([100, 17])
  })

  it('stays on the picture when all is nought and nothing is allowed', () => {
    const { html } = oneOf({ values: [0, 0], budget: null, how: null, means: null })

    expect(dotsOf(html, 'in')).toBe('M250 0h0M750 0h0')
    expect(html).not.toContain('measures it again')
    expect(html).toContain('class="rounds-of free"')
  })

  it.each([
    [2, 'start'],
    [20, 'middle'],
    [30, 'end'],
  ])('says since when within the picture: after %i rounds', (before, anchor) => {
    const { html } = oneOf({ values: [...nights(before, 20), ...nights(32 - before, 90)] })

    expect(html).toMatch(new RegExp(`text-anchor="${anchor}"\\s*>\\S`))
  })

  it('has what can be decided about it beside its number, and what was done to that', () => {
    const kept = measuring([
      { values: Array.from({ length: 20 }, (_, nth) => (nth % 5 === 1 ? 60 : 40)) },
    ])
    const path = 'moving-a-stop-city-map-whole'
    expect(oneIn(kept).html).toMatch(
      /<div class="decision" id="to-do" data-state="needs a person">\s*<h2>Can wait<\/h2>/,
    )
    expect(oneIn(kept).html).not.toContain('What was done')
    // It can wait, so none of its buttons is bright.
    expect(oneIn(kept).html).not.toContain('class="choice first')

    kept.decideMeasured(path, 'budget', now)
    const at = { measurement: path, name: 'measured' } as const
    kept.actOnWhy(at, { does: 'take', agent: 'hubot' }, now)
    const question = { words: 'For both?', choices: ['Both', 'This one'], pick: 0 }
    kept.actOnWhy(at, { does: 'ask', agent: 'hubot', question }, now)
    expect(oneIn(kept).html).toContain('class="choice first full"')
    expect(oneIn(kept).html).toMatch(/<div class="yours">[^]*<h2>Decide<\/h2>/)
    kept.actOnWhy(at, { does: 'give back', agent: 'hubot', why: 'I may not.' }, now)
    const { html, text } = oneIn(kept)
    expect(missingIn(text, html)).toEqual([])
    expect(readOf(html)).toContain('Asked to give it a budget of 60 ms')
    expect(readOf(html)).toContain('I may not. said by hubot')
    expect(html).toContain('<summary>What was done</summary>')
  })

  it('asks nothing where all is well, and has no number where no round counts', () => {
    const { html: calm } = oneIn(measuring([within]), 'moving-a-stop-line-map')
    expect(calm).toContain('class="is-known"')
    expect(calm).not.toContain('<form')
    expect(calm).not.toContain('Decide')

    const kept = measuring([{ values: [44] }], () => ({ isPushed: false, speed: null }))
    const { html } = oneIn(kept)
    expect(html).not.toContain('class="is-known"')
    expect(html).not.toContain('class="much')
    expect(html).not.toContain('The others of')
  })
})

// docs/specs/015-measurements/measurements.md, "Beside problems of errors"
describe('a problem that rounds told', () => {
  it('has its line where the errors stand, and its rounds where the versions do', () => {
    const { html, text } = problemIn(measuring([over]))

    expect(missingIn(text, html)).toEqual([])
    expect(html).toContain('<svg class="large"')
    expect(html).toContain(
      '<a href="/mona/tram/measured/moving-a-stop-city-map-whole">City map, whole</a>',
    )
    expect(readOf(html)).toContain('The last rounds of City map, whole')
    expect(countOf(html, /actions\/runs\/\d+/g)).toBe(8)
    for (const says of [
      '5 rounds in a row within its budget prove it mended.',
      'The machine does not explain it.',
      'From one round to the next it swings 1.1 times, while nothing changes.',
    ]) {
      expect(readOf(html)).toContain(says)
      expect(text).toContain(`- ${says}\n`)
    }
    expect(text).toContain('## The last rounds of City map, whole\n\n- 03:40, 03e8aab: 71 ms, over')
  })

  it('is solved once it ended by itself, and asks nobody for anything', () => {
    const kept = measuring([{ values: [...nights(9, 40), 73, 75, 71, ...nights(5, null)] }])
    const later = [4, 3, 2, 1, 0].map((ago) =>
      roundOf(ago, [{ ...dragging, measured: { is: 40 } }]),
    )
    kept.takeRounds(later, now)

    const { text, html } = problemIn(kept)
    expect(html).toContain('<svg class="large"')

    expect(text).not.toContain('prove it mended')
    expect(text).toContain('- problem: mona/tram/1, proven\n')
    expect(text).toContain('It is back within its budget.\n')
    expect(html).toContain('data-state="proven"')
    expect(html).not.toContain('<form')
  })

  it('has its line on the first page once it is open, with the style for that', () => {
    const html = firstIn(measuring([over]))

    expect(html).toMatch(/<div class="body">[^]*?<div class="rounds-of/)
    expect(html).toContain('.rounds .over{')
    expect(firstIn(measuring([within]))).not.toContain('.rounds .over{')
  })
})
