import { describe, expect, it } from 'vitest'
import {
  at,
  clock,
  course,
  event,
  hourly,
  names,
  problemsAt,
  thereWith,
  today,
  versions,
} from './ferry.ts'
import { HappenedPage } from './happened-page.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const evenly = (many: number, count: number) => Array.from({ length: many }, () => count)

/** A project that began so many hours before 14:00, and what came of it in each hour since then. */
const young = (
  began: number,
  each: Readonly<Record<string, readonly number[]>>,
  span: 1 | 7 = 1,
) => {
  const there = thereWith({
    since: today,
    began: at('2026-11-26T14:00') - began * 3_600_000,
    names: { ...names, groups: [] },
    versions: [...versions, { name: '2.9.0', cameOut: at('2026-11-26T09:40') }],
    daily: Object.entries(each).map(([words, counts]) => {
      const [category = '', action = '', type] = words.split(' ')
      return event(
        type === undefined ? [category, action] : [category, action, type],
        hourly(...counts),
      )
    }),
  })
  const page = HappenedPage.of('ferry', there, span, clock)
  return {
    page,
    says: [Wording.text(page.says), Wording.text(page.below)],
    told: [page.lead, ...page.also].flatMap((one) =>
      one === null ? [] : [[one.came, Wording.text(one.says), Wording.text(one.began)]],
    ),
  }
}

const wrong = (each: readonly number[]) => young(each.length, { 'send fail asleep': each }).told

/** What such a page says of a sum of which some is told since six hours alone. */
const sumWith = (late: number) => {
  const { page } = young(32, { 'send start': evenly(32, 10), 'send again': evenly(6, late) })
  return Wording.text(page.says)
}

// docs/specs/004-interface-design/pages.md, "The news of a young project"
/** The first sentence on so many files in each hour. */
const sentIn = (...counts: readonly number[]) => young(32, { 'send start': counts }).says[0]

describe('the news of a young project', () => {
  it('begins with what went wrong, and says in which hour most of that came and what came out then', () => {
    const { page, says, told } = young(10, {
      'send start': evenly(10, 30),
      'send fail asleep': [1, 1, 1, 1, 60, 1, 1, 1, 1, 2],
    })

    expect(says).toEqual([
      'The receiver was asleep, 70 times.',
      'Whether that is more than usual is known from 27 November, 10:00 on. Send: 370 in the first 11 hours.',
    ])
    expect(told).toEqual([
      [
        'went wrong',
        'The receiver was asleep, 70 times.',
        '60 of them came from 09:00 to 10:00, around the time that 2.9.0 came out.',
      ],
    ])
    expect(page.lead).toMatchObject({ verdict: 'worse', counts: { now: 70, was: null } })
    expect(PageText.ofHappened(page)).toContain(`## What went wrong

- went wrong: The receiver was asleep, 70 times.
  - event: send/fail/asleep
  - counted: 70
  - 60 of them came from 09:00 to 10:00, around the time that 2.9.0 came out.
  - to find out why: reflex why ferry/2026-11-26/happened/send/fail/asleep
`)
  })

  it('says nothing of the hour where none stands out, or where there are too few to tell', () => {
    expect(wrong(evenly(10, 4))).toEqual([['went wrong', 'The receiver was asleep, 40 times.', '']])
    expect(wrong([1, 30, 1])).toEqual([['went wrong', 'The receiver was asleep, 32 times.', '']])
    expect(wrong([0, 0, 0, 0, 0, 0, 30])).toEqual([
      ['went wrong', 'The receiver was asleep, 30 times.', 'All of them came since 14:00.'],
    ])
    expect(wrong([1, 0, 0, 0, 0, 0, 8])).toEqual([])
  })

  it('says nothing of what only came often, for that is neither good nor bad', () => {
    const { told } = young(12, {
      'send start': evenly(12, 3),
      'link view': [1, 1, 1, 1, 95, 1, 1, 1, 1, 1, 1, 1],
    })

    expect(told).toEqual([])
  })

  it('calls nothing good news for coming often, for that alone says nothing', () => {
    const { told } = young(10, { 'send start': evenly(10, 9), 'link open': evenly(10, 2) })

    expect(told).toEqual([])
  })

  it('stands beside the day before as soon as six hours have the same ones there', () => {
    const [before, since] = [evenly(24, 10), evenly(8, 10)]
    const failing = [...evenly(24, 3), 3, 3, 3, 3, 30, 30, 30, 30]
    const { says, told, page } = young(32, {
      'send start': [...before, ...since],
      'send fail asleep': failing,
    })

    expect(says).toEqual([
      'The receiver was asleep, 5.5 times as often.',
      'Send: 420 in 24 hours. Since 07:00 it is 212, twice as many as in the same hours of the day before.',
    ])
    expect(told).toEqual([
      [
        'changed',
        'The receiver was asleep, 5.5 times as often.',
        'It began at 11:00. No version came out then. Since 07:00 it is 132, 5.5 times as many as in the same hours of the day before.',
      ],
    ])
    expect(page.lead).toMatchObject({
      beganAgo: 3,
      ask: '2026-11-26/happened/send/fail/asleep',
      became: null,
    })
    expect(page.lead?.each).toHaveLength(24)
    expect(page.lead?.before).toBeNull()
  })

  it('holds nothing against hours in which it was not told yet', () => {
    const steadily = { 'send start': evenly(32, 10) }
    const since = (hours: number) => {
      const { page } = young(32, { ...steadily, 'send fail asleep': evenly(hours, 20) })
      return page.lead && [Wording.text(page.lead.says), Wording.text(page.lead.began)]
    }

    expect(since(6)).toEqual([
      'The receiver was asleep, 120 times.',
      '20 of them came since 14:00. It is told since 09:00, so the day before is not known.',
    ])
    // Of a day and six hours these six are known, and no more.
    expect(since(30)?.[1]).toBe(
      'Since 09:00 it is 120, as many as in the same hours of the day before.',
    )
  })

  it('holds a sum against the day before only where nearly all of it was told then', () => {
    expect(sumWith(1)).toMatch(/^Send: 246 in 24 hours\. Since 07:00 it is 86, /)
    expect(sumWith(9)).toBe('Send: 294 in 24 hours.')
  })

  it('says how it stands beside the day before where nothing came since', () => {
    expect(sentIn(...evenly(20, 5), ...evenly(12, 0))).toMatch(
      / in 24 hours\. Since 07:00 not one came, and \d+ in the same hours of the day before\.$/,
    )
  })

  it('names a problem and a version that came with the hour in which it began', () => {
    const failing = [...evenly(24, 3), ...evenly(18, 3), ...evenly(6, 30)]
    const there = thereWith({
      daily: [
        event(['send', 'start'], hourly(...evenly(48, 9))),
        event(['send', 'fail', 'asleep'], { ...hourly(...failing), days: course(72).days }),
      ],
      versions: [{ name: '2.9.0', cameOut: at('2026-11-26T08:10') }],
      problems: problemsAt('2026-11-26T07:59', '2026-11-26T09:59', '2026-11-26T10:00'),
    })
    const { lead, releases } = HappenedPage.of('ferry', there, 1, clock)

    expect(lead && Wording.text(lead.began)).toBe(
      'It began at 09:00, around the time that 2.9.0 came out.',
    )
    expect(lead && Wording.text(lead.since)).toBe('since 2.9.0')
    expect(lead?.problems.map(({ number }) => number)).toEqual([38])
    expect(releases).toEqual([{ ago: 6, says: '2.9.0' }])
  })

  it('says of what came once or twice only that', () => {
    const once = young(3, { 'send start': [1] })
    const none = young(400, { 'send start': [...evenly(20, 1), ...evenly(28, 0)] })

    expect(once.says).toEqual(['Files sent, once in the first 4 hours.', ''])
    expect(none.says).toEqual([
      'Files sent, not once in 24 hours, and 20 the day before.',
      'Nothing else changed more than usual.',
    ])
  })

  it('goes by the day when that is asked for', () => {
    const { says, told } = young(
      40,
      { 'send start': evenly(40, 2), 'send fail asleep': [...evenly(39, 0), 20] },
      7,
    )

    expect(says[1]).toBe(
      'Whether that is more than usual is known from 8 December on. Send: 100 since 24 November.',
    )
    expect(told).toEqual([['went wrong', 'The receiver was asleep, 20 times.', '']])
  })
})
