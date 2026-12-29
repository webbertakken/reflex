import { Clock, MeasuredPage, MeasurementPage, PageText } from '@reflex/handover'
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
    expect(readOf(html)).toContain('One of three is over budget.')
  })

  it('opens with the problem that needs a person, its number large, and what can be done', () => {
    const { html } = pageOf(over, within)

    expect(html).toMatch(/<p class="huge bad">\s*73 <small>ms<\/small>\s*<\/p>/)
    expect(readOf(html)).toContain('was under 50 ms before 24 December')
    expect(html).toContain('id="problem-1" data-state="needs a person"')
    expect(html).toMatch(/<form method="post" action="\/mona\/tram\/1">/)
    expect(html).toContain('<button class="choice first">Let an agent repair it</button>')
    expect(html).not.toContain('It waits for you')
    expect(html).not.toContain('class="later"')
  })

  it('has the other problems beside it, before what needs nobody', () => {
    const html = mainOf(pageOf(over, { ...over, group: 'Opening' }, once('Drawing')).html)

    const [problem, look] = [html.indexOf('id="problem-2"'), html.indexOf('Over once')]
    expect(problem).toBeGreaterThan(html.indexOf('id="problem-1"'))
    expect(look).toBeGreaterThan(problem)
    expect(html).toContain('<a href="/mona/tram/measured/drawing-city-map-whole"')
  })

  it('says where the work of an agent stands, and what it said', () => {
    const kept = measuring([over])
    kept.decide(1, 'repair', now)
    expect(readOf(pageIn(kept).html)).toMatch(/waits for an agent/)

    kept.act(1, { does: 'take', agent: 'hubot' }, now)
    expect(readOf(pageIn(kept).html)).toContain('An agent has it')
    kept.act(
      1,
      {
        does: 'ask',
        agent: 'hubot',
        question: { words: 'Which map?', choices: ['The city map', 'All'], pick: 0 },
      },
      now,
    )
    expect(readOf(pageIn(kept).html)).toContain('Which map?')
  })

  it('has six with their line, and the others behind a press', () => {
    const groups = Array.from({ length: 9 }, (_, nth) => once(`Group ${nth}`))

    const { html } = pageOf(...groups)
    expect(html).toContain('<summary>3 more to look at</summary>')
    expect(html).not.toContain('class="lead')
    expect(pageOf(...groups.slice(0, 6)).html).not.toContain('more to look at')
  })

  it('has each group folded with the line of the one that is told of first, unless it is alone', () => {
    const { html } = pageOf(over, within, { ...within, group: 'Opening' })

    expect(countOf(html, /<details class="group" ?>/g)).toBe(2)
    expect(readOf(html)).toMatch(/Moving a stop 1 of 2 over /)
    expect(readOf(html)).toMatch(/Opening 1 within /)
    expect(html).toMatch(/Line map<span class="vh">, within its budget<\/span>/)
    expect(html).toMatch(/City map, whole<small>over its budget<\/small>/)
    expect(pageOf(within).html).toContain('<details class="group" open>')
  })

  it('says of a group how many were over once, and when one was measured that the last round had not', () => {
    const { html, text } = pageOf(once('Opening'), {
      ...within,
      group: 'Opening',
      values: [40, 40, null],
    })

    expect(readOf(html)).toContain('1 of 2 over once')
    expect(text).toContain('## Opening: 1 of 2 over once')
    expect(html).toContain('<small>measured yesterday, 03:40</small>')
  })

  it('has the command that sends the first round, and nothing else, before that', () => {
    const { html } = pageOf()

    expect(readOf(html)).toContain(
      'The first round comes with reflex measured mona/ tram round.json',
    )
    expect(html).not.toContain('<h2')
  })

  it('says of no budget that it is one, where the makers took it away', () => {
    const kept = measuring([{ values: [70, 72, 74, null] }])
    kept.takeRounds([roundOf(0, [{ ...dragging, budget: null, measured: { is: 73 } }])], now)

    const { html, text } = pageIn(kept)
    expect(html).toContain('class="lead')
    expect(html).not.toContain('Its budget is')
    expect(html).not.toContain('class="its-budget"')
    expect(text).toContain('furthest over: City map, whole: 73 ms.\n')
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
      'Moving a stop, City map, whole: 71 ms, over its budget of 50 ms.',
    )
    expect(readOf(html)).toContain('Measured by yarn measure:map')
    expect(html).toContain('<a href="/mona/tram/measured/moving-a-stop-line-map"')
    expect(html).toContain('id="problem-1" data-state="needs a person"')
  })

  it('has a line on which each kind of round looks otherwise, and no line joins them', () => {
    const { html } = oneOf({ values: [UNDER, 40, 73, 75, 71] }, [mine])

    expect(html).toContain('role="img" aria-label="over its budget in 3 of 5 rounds"')
    expect(dotsOf(html, 'under')).toMatch(/^M83 \d+h0$/)
    expect(dotsOf(html, 'in')).toMatch(/^M250 \d+h0$/)
    expect(dotsOf(html, 'over')).toMatch(/^(M\d+ \d+h0){3}$/)
    expect(dotsOf(html, 'apart')).toBe(dotsOf(html, 'hole'))
    expect(dotsOf(html, 'began')).toBe('M333 0V100')
    expect(readOf(html)).toMatch(/not pushed over within somewhere under middle/)
  })

  it('has the table of eight rounds, and the older ones behind a press', () => {
    const { html } = oneOf({ values: [...nights(9, 40), 73] }, [mine])

    expect(html).toContain('<summary>3 more</summary>')
    expect(html).toContain('<a href="https://github.com/mona/tram/actions/runs/1000">03:40</a>')
    expect(html).toMatch(/<code>03e9aab<\/code\s*><small>not pushed<\/small>/)
    expect(html).toMatch(/<b class="bad">73 ms<span class="vh">, over<\/span><\/b\s*>/)
  })

  it('has the line since the first round where there are more than 32, with smaller dots for many', () => {
    const { html } = oneOf({ values: nights(70, 40) })

    expect(readOf(html)).toContain('Since the first round')
    expect(html).toContain('class="rounds crowded"')
    expect(readOf(html)).toContain('38 rounds came before those.')
    expect(oneOf({ values: nights(32, 40) }).html).not.toContain('Since the first round')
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
    expect(html).not.toContain('Measured by')
    expect(html).toContain('class="rounds-of free"')
  })

  it.each([
    [2, 'start'],
    [20, 'middle'],
    [30, 'end'],
  ])('names the commit where it began within the picture: after %i rounds', (before, anchor) => {
    const { html } = oneOf({ values: [...nights(before, 20), ...nights(32 - before, 90)] })

    expect(html).toMatch(new RegExp(`text-anchor="${anchor}"\\s*>0`))
  })

  it('has what is known alone where nothing is asked, and neither where no round counts', () => {
    const { html: calm } = oneIn(measuring([within]), 'moving-a-stop-line-map')
    expect(calm).toContain('What is known')
    expect(calm).not.toContain('<form')

    const kept = measuring([{ values: [44] }], () => ({ isPushed: false, speed: null }))
    const { html } = oneIn(kept)
    expect(html).not.toContain('What is known')
    expect(html).not.toContain('Beside it')
  })
})
