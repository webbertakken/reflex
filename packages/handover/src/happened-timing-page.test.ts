import type { HappenedThere } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import {
  course,
  event,
  hourly,
  inWeeks,
  clock,
  sent,
  slower,
  taken,
  thereWith,
  timing,
  today,
  type ThereGiven,
} from './ferry.ts'
import { HappenedEventPage } from './happened-event-page.ts'
import { HappenedPage } from './happened-page.ts'
import { HappenedTimingPage } from './happened-timing-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const NONE = course(0)

const thereOf = (
  timings: NonNullable<HappenedThere['names']['timings']>,
  daily: HappenedThere['daily'],
  more: ThereGiven = {},
) => thereWith({ names: { names: [], groups: [], timings }, daily: [sent, ...daily], ...more })

const opening = (more: object = {}, there: ThereGiven = {}) =>
  thereOf([timing('Opening a file', more)], slower, there)

const pageOf = (there = opening(), span: DaysOfPage = 7, name = 'Opening a file') =>
  HappenedTimingPage.of('ferry', there, name, span, clock)
const newsOf = (there = opening(), span: DaysOfPage = 7) =>
  HappenedPage.of('ferry', there, span, clock)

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

const boundsOf = (more: object) => {
  const [first = []] = pageOf(opening(more))?.known ?? []
  return Wording.text(first)
}

// docs/specs/004-interface-design/pages.md, "The page of a timing"
describe('the page of a timing', () => {
  it('tells an agent how long three of four took, and what that was before', () => {
    const page = pageOf()

    expect(page && PageText.ofHappenedTiming(page)).toMatchInlineSnapshot(`
      "# Opening a file: 1.1 s, which could be better.

      Opening a file, from the press on. Three of four took at most 1.1 s.
      This timing alone. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

      ## What three of four stayed within

      - 24 hours: 2.8 s, was 2.8 s
      - 7 days: 1.1 s, was 750 ms
      - 30 days: 800 ms, was 750 ms
      - Since 28 August: 780 ms

      ## What is known

      - timing: Opening a file
      - worse: it was 750 ms before
      - Up to 1 s is good, and over 4 s is poor.
      - Half of them took at most 710 ms, and 19 of 20 took at most 3.4 s.
      - Its highest day was 25 November, with 2.8 s.
      - It was counted 140 times in 7 days. All of these numbers are estimates, for only the range of each is counted.

      ## How good they were

      - good: 74 %
      - could be better: 26 %

      ## In which range

      - up to 500 ms: 46
      - 500 ms to 1 s: 58
      - 1 to 4 s: 36
      - over 4 s: 0
      "
    `)
  })

  it('has a line of how long three of four took on each day, with a gap for a day with too few', () => {
    const few = taken('Opening a file', [course(8, 8, 2, 8), NONE, NONE, NONE])
    const days = pageOf(thereOf([timing('Opening a file')], few))?.timing.days

    expect(days?.slice(-4)).toEqual([500, 500, null, 500])
    expect(days).toHaveLength(30)
  })

  it('says over a bound where nobody knows by how much', () => {
    const page = pageOf(thereOf([timing('Opening a file')], always(3)))

    expect(page?.timing).toMatchObject({ now: 'over 4 s', rating: 'poor', verdict: null })
    expect(page && Wording.text(page.says)).toBe('Opening a file: over 4 s, which is poor.')
    expect(page && Wording.text(page.below)).toMatch(/ More than one of four took over 4 s\.$/)
    expect(page?.shares).toEqual([{ rating: 'poor', share: 1, says: '100 %' }])
    expect(page?.known.map(Wording.text)).toContain('More than one of 20 took over 4 s.')
  })

  it('says that there are too few, and still how many', () => {
    const page = pageOf(thereOf([timing('Opening a file')], always(0, 'Opening a file', 2)))

    expect(Wording.text(page?.says ?? [])).toBe('Opening a file: too few to tell.')
    expect(page?.known.map(Wording.text)).toEqual([
      'Up to 1 s is good, and over 4 s is poor.',
      'It was counted 14 times in 7 days.',
    ])
    expect(page?.timing).toMatchObject({ now: null, rating: null, verdict: null })
    expect(page?.shares).toEqual([])
  })

  it('holds nothing against a time that was not seen whole, nor in a year', () => {
    const young = pageOf(opening({}, { since: today - 5 }))

    expect(young?.timing).toMatchObject({ was: null, verdict: null })
    expect(Wording.text(young?.until ?? [])).toContain(
      'Whether that is more than usual is known from',
    )
    expect(pageOf(opening(), 365)?.times.at(-1)).toMatchObject({
      name: 'Since 28 August',
      was: null,
    })
  })

  it('is told in milliseconds, seconds, minutes or without a unit', () => {
    expect(inUnits({})?.timing.now).toBe('880 ms')
    expect(inUnits(upTo(1000, 20_000))?.timing.now).toBe('15 s')
    expect(inUnits(upTo(1000, 900_000))?.timing.now).toBe('11 min')
    expect(inUnits({ ...upTo(0.05, 0.1), unit: undefined })?.timing.now).toBe('0.088')
    expect(inUnits({ ...upTo(0.05, 0.1), unit: undefined })?.ranges).toEqual([
      { name: 'up to 0.05', now: 0, rating: 'good' },
      { name: '0.05 to 0.1', now: 140, rating: 'good' },
    ])
  })

  it('stays within a number or goes over it, where that is no time', () => {
    const jumps = (range: number) => {
      const page = pageOf(
        thereOf([timing('Opening a file', { ...upTo(0.1, 0.25), unit: undefined })], always(range)),
      )
      return page && [page.says, page.below].map(Wording.text)
    }

    expect(jumps(0)).toEqual([
      'Opening a file: 0.1, which is good.',
      'Opening a file, from the press on. Three of four stayed within 0.1.',
    ])
    const open = { unit: undefined, good: undefined, poor: undefined }
    const page = pageOf(thereOf([timing('Opening a file', open)], always(3)))
    expect(page && Wording.text(page.below)).toMatch(/ More than one of four went over 4000\.$/)
    expect(page).toMatchObject({ shares: [], good: null })
  })

  it('leaves out half of them where three of four say as much, and the highest of a single day', () => {
    const page = pageOf(thereOf([timing('Opening a file')], always(0)))
    const one = taken('Opening a file', [course(20, 20), NONE, NONE, NONE])

    expect(page?.known.map(Wording.text)).toEqual([
      'Up to 1 s is good, and over 4 s is poor.',
      '19 of 20 took at most 500 ms.',
      'Its highest day was 25 November, with 500 ms.',
      expect.stringMatching(/^It was counted 140 times/),
    ])
    const single = pageOf(thereOf([timing('Opening a file')], one, { since: today - 1 }))
    expect(single?.known.map(Wording.text).join(' ')).not.toContain('Its highest')
  })

  it('has its highest hour in a day', () => {
    const [quick, , slow] = slower
    const page = pageOf(
      thereOf(
        [timing('Opening a file')],
        [quick, slow].flatMap((one, nth) =>
          one === undefined
            ? []
            : [event(one.event, hourly(...(nth === 0 ? [20, 0, 20] : [0, 20, 0])))],
        ),
      ),
      1,
    )

    expect(page?.known.map(Wording.text)).toContain(
      'Its highest hour was from 13:00 to 14:00, with 3.3 s.',
    )
  })

  it('has its highest week in a year', () => {
    const [quick, , slow] = slower
    const page = pageOf(
      thereOf(
        [timing('Opening a file')],
        [quick, slow].flatMap((one, nth) =>
          one === undefined ? [] : [inWeeks(one, nth === 0 ? 20 : 0, nth === 0 ? 0 : 20, 20)],
        ),
        { since: today - 800 },
      ),
      365,
    )

    expect(page?.known.map(Wording.text)).toContain(
      'Its highest week began on 13 November, with 3.3 s.',
    )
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

  it('is as good as the number that it tells', () => {
    // Three of four took at most 875 ms, which is told as 880 ms.
    expect(rated({ good: 878 }, 1)).toBe('could be better')
    expect(rated({ good: 880 }, 1)).toBe('good')
    expect(rated({ good: 500, poor: 880 }, 1)).toBe('could be better')
    expect(rated({ good: 500, poor: 878 }, 1)).toBe('poor')
  })

  it('says from where on it is good or poor, as far as its makers do', () => {
    expect(boundsOf({ poor: undefined })).toBe('Up to 1 s is good.')
    expect(boundsOf({ good: undefined })).toBe('Over 4 s is poor.')
    expect(boundsOf({ good: undefined, poor: undefined })).toBe(
      'Half of them took at most 710 ms, and 19 of 20 took at most 3.4 s.',
    )
  })

  it('is no page of what has another name, and says of one that never came that there are too few', () => {
    expect(pageOf(opening(), 7, 'Closing a file')).toBeNull()
    expect(pageOf(thereOf([timing('Opening a file')], []))?.timing).toMatchObject({
      now: null,
      many: 0,
    })
  })
})

describe('how long it takes, among what happens', () => {
  it('is told with what changed, and its ranges are no news by themselves', () => {
    const page = newsOf()
    const text = PageText.ofHappened(page)

    expect(Wording.text(page.below)).toMatch(/ Opening a file got slower\.$/)
    expect(text).toContain(`## How long it takes three of four

- Opening a file: 1.1 s, was 750 ms, could be better, worse
`)
    expect(page.changed).toEqual([])
    expect(page.groups.map(({ name }) => name)).toEqual(['send'])
    expect(newsOf(thereWith()).timings).toBeNull()
  })

  it('is not among all that happened, nor among what people did', () => {
    const [with_, without] = [newsOf(), newsOf(thereWith({ daily: [sent] }))]

    expect(with_.times.map(({ now: often }) => often)).toEqual(
      without.times.map(({ now: often }) => often),
    )
    expect(with_.answers.map(({ now: often }) => often)).toEqual(
      without.answers.map(({ now: often }) => often),
    )
  })

  it('went up or down where it is no time', () => {
    const page = newsOf(opening({ unit: undefined }))

    expect(Wording.text(page.below)).toMatch(/ Opening a file went up\.$/)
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

  it('names those with too few to tell and those that did not come, without a row', () => {
    const its = ['A', 'B', 'C']
    const daily = [...always(0, 'A'), ...always(0, 'B', 2)]
    const page = newsOf(
      thereOf(
        its.map((name) => timing(name)),
        daily,
      ),
    )

    expect(page.timings).toMatchObject({
      first: [{ name: 'A' }],
      others: [],
      few: ['B'],
      silent: ['C'],
    })
    expect(PageText.ofHappened(page)).toContain('- too few to tell: B\n- not in these days: C\n')
    const none = newsOf(
      thereOf(
        its.map((name) => timing(name)),
        [],
      ),
    )
    expect(none.timings).toEqual({ first: [], others: [], few: [], silent: its })
  })

  it('leads there from one of its ranges', () => {
    const page = HappenedEventPage.of(
      'ferry',
      opening(),
      ['Opening a file', 'took', 'range 1'],
      7,
      clock,
    )

    expect(page && PageText.ofHappenedEvent(page)).toContain('- a range of: Opening a file\n')
    expect(HappenedEventPage.of('ferry', opening(), ['send', 'start'], 7, clock)?.timing).toBeNull()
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
