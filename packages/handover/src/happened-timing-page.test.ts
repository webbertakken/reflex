import type { HappenedThere } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { course, now, sent, slower, taken, thereWith, timing, today } from './ferry.ts'
import { HappenedPage } from './happened-page.ts'
import { HappenedTimingPage } from './happened-timing-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const NONE = course(0)

const thereOf = (
  timings: NonNullable<HappenedThere['names']['timings']>,
  daily: HappenedThere['daily'],
  more: Partial<HappenedThere> = {},
) => thereWith({ names: { names: [], groups: [], timings }, daily: [sent, ...daily], ...more })

const opening = (more: object = {}, there: Partial<HappenedThere> = {}) =>
  thereOf([timing('Opening a file', more)], slower, there)

const pageOf = (there = opening(), span: DaysOfPage = 7, name = 'Opening a file') =>
  HappenedTimingPage.of('ferry', there, name, span, now)
const newsOf = (there = opening(), span: DaysOfPage = 7) =>
  HappenedPage.of('ferry', there, span, now)

/** All that came every day fell into one of these ranges. */
const always = (range: number, name = 'Opening a file', often = 20) => {
  const all = course(often)
  return taken(name, [
    range === 0 ? all : NONE,
    range === 1 ? all : NONE,
    range === 2 ? all : NONE,
    range === 3 ? all : NONE,
  ])
}

const inUnits = (more: object) => pageOf(thereOf([timing('Opening a file', more)], always(1)))

const upTo = (one: number, other: number) => ({
  good: other,
  poor: other,
  ranges: [one, other].map((bound, nth) => ({
    events: [['Opening a file', 'took', `range ${nth}`]],
    upTo: bound,
  })),
})

const rated = (more: object, range: number) =>
  pageOf(thereOf([timing('Opening a file', more)], always(range)))?.timing.rating

// docs/specs/004-interface-design/pages.md, "The page of a timing"
describe('the page of a timing', () => {
  it('tells an agent how long three of four took, and what that was before', () => {
    const page = pageOf()

    expect(page && PageText.ofHappenedTiming(page)).toMatchInlineSnapshot(`
      "# Opening a file: three of four took at most 1.1 s.

      Opening a file, from the press on. That could be better.
      This timing alone. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

      ## How long three of four took at most

      - Today: 2.8 s
      - 7 days: 1.1 s, was 750 ms
      - 30 days: 800 ms, was 750 ms
      - A year: 780 ms

      ## What is known

      - timing: Opening a file
      - worse: it was 750 ms before
      - Half of them took at most 710 ms.
      - 19 of 20 took at most 3.4 s.
      - It was counted 140 times in the last 7 days.

      ## In which range

      - up to 500 ms: 46
      - up to 1 s: 58
      - up to 4 s: 36
      - over 4 s: 0
      "
    `)
  })

  it('has a line of how long three of four took on each day, with a gap for a day with too few', () => {
    const few = taken('Opening a file', [course(8, 8, 2, 8), NONE, NONE, NONE])
    const days = pageOf(thereOf([timing('Opening a file')], few))?.timing.days

    expect(days?.slice(-4)).toEqual([375, 375, null, 375])
    expect(days).toHaveLength(30)
  })

  it('says over a bound where nobody knows by how much', () => {
    const page = pageOf(thereOf([timing('Opening a file')], always(3)))

    expect(page?.timing).toMatchObject({ now: 'over 4 s', rating: 'poor', verdict: null })
  })

  it('says that there are too few, and still how many', () => {
    const page = pageOf(thereOf([timing('Opening a file')], always(0, 'Opening a file', 2)))

    expect(Wording.text(page?.says ?? [])).toBe('Opening a file: too few to tell how long.')
    expect(page?.known.map(Wording.text)).toEqual(['It was counted 14 times in the last 7 days.'])
    expect(page?.timing).toMatchObject({ now: null, rating: null, verdict: null })
  })

  it('holds nothing against a time that was not seen whole, nor in a year', () => {
    const young = pageOf(opening({}, { since: today - 5 }))

    expect(young?.timing).toMatchObject({ was: null, verdict: null })
    expect(Wording.text(young?.until ?? [])).toContain('7 days can be compared from')
    expect(pageOf(opening(), 365)?.times.at(-1)).toMatchObject({ name: 'A year', was: null })
  })

  it('is told in milliseconds, seconds, minutes or without a unit', () => {
    expect(inUnits({})?.timing.now).toBe('880 ms')
    expect(inUnits(upTo(1000, 20_000))?.timing.now).toBe('15 s')
    expect(inUnits(upTo(1000, 900_000))?.timing.now).toBe('11 min')
    expect(inUnits({ ...upTo(0.05, 0.1), unit: undefined })?.timing.now).toBe('0.088')
    expect(inUnits({ ...upTo(0.05, 0.1), unit: undefined })?.ranges).toEqual([
      { name: 'up to 0.05', now: 0 },
      { name: 'up to 0.1', now: 140 },
    ])
  })

  it('is good up to one bound and poor from another on, as far as its makers say', () => {
    const silent = { good: undefined, poor: undefined }

    expect([0, 1, 2, 3].map((range) => rated({}, range))).toEqual([
      'good',
      'good',
      'could be better',
      'poor',
    ])
    expect(rated(silent, 1)).toBeNull()
    expect(rated({ ...silent, good: 500 }, 1)).toBe('could be better')
    expect(rated({ ...silent, good: 5000 }, 3)).toBe('could be better')
    expect(rated({ ...silent, poor: 600 }, 1)).toBe('poor')
    expect(rated({ ...silent, poor: 900 }, 1)).toBe('could be better')
  })

  it('is no page of what has another name, or was never told', () => {
    expect(pageOf(opening(), 7, 'Closing a file')).toBeNull()
    expect(pageOf(thereOf([timing('Opening a file')], []))).toBeNull()
  })
})

describe('how long it takes, among what happens', () => {
  it('is told with what changed, and its ranges are no news by themselves', () => {
    const page = newsOf()
    const text = PageText.ofHappened(page)

    expect(Wording.text(page.below)).toMatch(/ Opening a file got slower\.$/)
    expect(text).toContain(`## How long three of four took at most

- Opening a file: 1.1 s, was 750 ms, could be better, worse
`)
    expect(page.changed).toEqual([])
    expect(page.most.map(({ name }) => name)).toEqual(['send start'])
    expect(newsOf(thereWith()).timings).toBeNull()
  })

  it('has what got slower first, then what got faster, then what is furthest from good', () => {
    const names = ['A', 'B', 'C', 'D', 'E']
    const faster = taken('B', [course(0, 20, 20, 20), NONE, course(20, 0, 0, 0), NONE])
    const page = newsOf(
      thereOf(
        names.map((name) => timing(name, name === 'D' ? { good: undefined } : {})),
        [
          ...always(0, 'A'),
          ...faster,
          ...always(2, 'C'),
          ...always(2, 'D'),
          ...slower.map((one) => ({ ...one, event: ['E', 'took', one.event[2] ?? ''] as const })),
        ],
      ),
    )

    expect(page.timings?.first.map(({ name }) => name)).toEqual(['E', 'B', 'C', 'A', 'D'])
    expect(Wording.text(page.below)).toMatch(/ E got slower\. B got faster\.$/)
  })

  it('has room for eight, and names the others', () => {
    const names = Array.from({ length: 10 }, (_, nth) => `Step ${nth}`)
    const page = newsOf(
      thereOf(
        names.map((name) => timing(name)),
        names.flatMap((name) =>
          slower.map((one) => ({ ...one, event: [name, 'took', one.event[2] ?? ''] as const })),
        ),
      ),
    )

    expect(page.timings?.first).toHaveLength(8)
    expect(page.timings?.others).toEqual(['Step 8', 'Step 9'])
    expect(Wording.text(page.below)).toContain('Ten timings got slower.')
    expect(PageText.ofHappened(page)).toContain('- others: Step 8, Step 9\n')
  })
})
