import { Day } from '@reflex/counting'
import { FirstPage, PageText, type Answer } from '@reflex/handover'
import {
  answer,
  clock,
  ferry,
  harbour,
  hoursOf,
  now,
  problem,
  pulseOf,
  since,
  tram,
} from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { readOf } from './read-page.ts'

const files = {
  sentences: '/_/sentences.woff2',
  mono: '/_/mono.woff2',
  script: '/_/page.js',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}

const drawn = (...answers: readonly Answer[]) =>
  PageHtml.of(FirstPage.of(answers, since, clock), { files, zone: 'UTC', asked: {} })

const lanesIn = (page: string) => page.split('<li class="lane">').slice(1)

const turned = (came: number, before: number | null, more: 'good' | 'bad' | null = null) => {
  const lately = { now: came, before, isWorkedOut: false }
  return drawn(answer('ferry', {}, { pulse: pulseOf({ lately, more }) }))
}

const stopped = (number: number, hours: number, errors: number) =>
  problem(number, {
    errors,
    hours: hoursOf({ 12: errors }),
    rate: { errors, during: 6 * 3_600_000, silentFor: hours * 3_600_000, goesOn: false },
  })

// docs/specs/004-interface-design/pages.md, "The lanes"
describe('the lanes', () => {
  it('have the name of each project, how it is, how much of it there is, its hours and why', () => {
    const [first = '', ...others] = lanesIn(drawn(harbour, tram, ferry))

    expect(others).toHaveLength(2)
    expect(first).toContain('<a href="/harbour">harbour</a>')
    expect(first).toMatch(
      /class="health is-failing"\s*><svg viewBox="0 0 16 16" aria-hidden="true">/,
    )
    expect(readOf(first)).toMatch(/about 8,204\s+repositories this month\s+,\s+last month 9,655/)
    expect(first).toContain('aria-label="Errors came in 6 of 24 hours."')
    // What the page asks beside it is told there.
    expect(readOf(first)).toContain(
      'Problem 51 goes on, and waits for you. The last one came within the last hour.',
    )
  })

  it('have the shape of each health, and no sentence where its word says it all', () => {
    const [well = ''] = lanesIn(drawn(answer('ferry', {})))
    expect(well).not.toContain('class="why"')

    const awaited = answer('ferry', {}, { lastMessage: null, pulse: pulseOf({}, { ran: 0 }) })
    const [fresh = ''] = lanesIn(drawn(awaited))
    expect(readOf(fresh)).toMatch(/New\s+It waits for its first message\./)
    expect(fresh).not.toMatch(/class="(?:vital|beat)"/)
  })

  it('lead to the page of a project for more than two reasons, on the page and in its text', () => {
    const bad = {
      name: 'Turns cut off',
      count: 200,
      event: null,
      isOfVital: false,
      among: 101,
      day: Day.of(new Date(now)),
      became: null,
    }
    const page = FirstPage.of(
      [
        answer(
          'ferry',
          { new: [stopped(1, 5, 9), stopped(2, 3, 1)] },
          { pulse: pulseOf({}, { bad }) },
        ),
      ],
      since,
      clock,
    )
    const [lane = ''] = lanesIn(PageHtml.of(page, { files, zone: 'UTC', asked: {} }))

    expect(lane).toContain('<a href="/ferry/1">')
    expect(lane).toMatch(/<a href="\/ferry"\s*>Two more<\/a\s*> on its page\./)
    expect(lane).not.toContain('Turns cut off')
    expect(PageText.of(page)).toContain('  - all of it: reflex show ferry\n')
  })

  it('tell of what runs by the clock when it ran', () => {
    const vital = {
      counts: { group: 'The daily run', called: null },
      each: [1, 1, 1, 0],
      onTime: 3,
    } as const
    const lately = { now: 0, before: 1, isWorkedOut: false }
    const [lane = ''] = lanesIn(
      drawn(
        answer(
          'ferry',
          {},
          { lastMessage: now - 20 * 3_600_000, pulse: pulseOf({ ...vital, lately }, { ran: 0 }) },
        ),
      ),
    )

    expect(lane).toMatch(/<b>12:40<\/b>/)
    expect(readOf(lane)).toMatch(/the daily run, yesterday .* It is due again about 12:40\./)
  })

  it('begin with one or two letters of a name, without its account', () => {
    const faces = ['mona/night-watch', 'ferry', 'mona/tram.example'].map(
      (project) =>
        /class="face" aria-hidden="true"\s*>([^<]*)</.exec(drawn(answer(project, {})))?.[1],
    )

    expect(faces).toEqual(['Nw', 'F', 'Te'])
  })

  it('say what became of what went wrong, with a press beside it that finds out why', () => {
    const bad = {
      name: 'Trips broken off',
      count: 40,
      event: ['trip', 'stop'],
      isOfVital: false,
      among: 101,
      day: Day.of(new Date('2026-11-29')),
      became: { count: 38, says: 'sailed after all', others: null },
    } as const
    const page = FirstPage.of([answer('ferry', {}, { pulse: pulseOf({}, { bad }) })], since, clock)
    const [lane = ''] = lanesIn(PageHtml.of(page, { files, zone: 'UTC', asked: {} }))

    expect(readOf(lane)).toContain(
      'Trips broken off , 40 times in 24 hours. All but 2 of them sailed after all. Find out why',
    )
    expect(lane).toContain('href="/ferry/2026-11-29/happened/trip/stop">Find out why</a>')
    expect(PageText.of(page)).toContain(
      '  - to find out why: reflex why ferry/2026-11-29/happened/trip/stop\n',
    )
  })

  // Colours and columns say nothing to who only hears the page, and each beat says its hours in words.
  it('leave out aloud what only explains how they look', () => {
    const page = drawn(harbour, tram)

    expect(page).toContain('<p class="legend" aria-hidden="true">')
    expect(page).toMatch(/<span aria-hidden="true"\s*>, taller when busier<\/span/)
  })

  it('stand between what is to decide and what can wait, and agents after those', () => {
    const page = drawn(harbour, tram)
    const at = ['class="yours"', 'class="lanes"', 'class="can-wait"', 'class="goes-on"'].map(
      (part) => page.indexOf(part),
    )

    expect(at).not.toContain(-1)
    expect(at).toEqual(at.toSorted((one, other) => one - other))
  })

  it('point up or down beside what there was yesterday, where that can be told', () => {
    expect(turned(80, 40)).toMatch(/<path d="M2 11L8 4l6 7z" \/><\/svg>the day before 40</)
    expect(turned(40, 80)).toMatch(/<path d="M2 5l6 7 6-7z" \/><\/svg>the day before 80</)
    expect(turned(40, null)).not.toContain('the day before')
  })

  it('point in the colour of better or worse, with that word, where the makers say what more is', () => {
    const beside = (more: 'good' | 'bad') => readOf(turned(80, 40, more))

    expect(turned(80, 40, 'good')).toContain('class="good"')
    expect(beside('good')).toContain('better , the day before 40')
    expect(turned(80, 40, 'bad')).toContain('class="bad"')
    expect(beside('bad')).toContain('worse , the day before 40')
  })

  it('have a column for each hour that had something, red from below as far as it went wrong', () => {
    const page = drawn(
      answer(
        'ferry',
        {},
        {
          pulse: {
            ...pulseOf({}, { errors: { 0: 50, 1: 1, 2: 1, 5: 1 } }),
            ran: [100, 0, 25, 0, 0, 0],
          },
        },
      ),
    )

    expect(page).toContain('<path d="M5 32v-32M25 32v-16" />')
    // An error is seen in an hour of which nothing else is known, and among many that went well.
    expect(page).toContain('<path class="wrong" d="M5 32v-16M15 32v-10M25 32v-10M55 32v-10" />')
  })

  it('have neither a number nor hours for a project that did not answer', () => {
    const [lane = ''] = lanesIn(drawn({ project: 'harbour', news: null }))

    expect(readOf(lane)).toMatch(/No answer\s+Nothing of it is counted here\./)
    expect(lane).not.toMatch(/class="(?:vital|beat)"/)
  })
})
