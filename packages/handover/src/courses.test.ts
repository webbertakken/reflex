import type { EventByDay } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import * as ferry from './ferry.ts'
import { HappenedEventPage } from './happened-event-page.ts'
import { HappenedPage } from './happened-page.ts'
import { Happenings } from './happenings.ts'
import { ShortNews } from './short-news.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const LONG_AGO = ferry.now - 300 * 24 * HOUR

/** So many an hour for so many hours, until so many hours ago. */
const until = (ago: number, each: number, hours = 49 - ago) =>
  ferry.hourly(
    ...Array.from({ length: hours }, () => each),
    ...Array.from({ length: ago }, () => 0),
  )

const known = (words: EventByDay['event'], course: typeof ferry.sent.by.person, since: number) =>
  ferry.event(words, course, undefined, undefined, since)

const lately = ferry.now - 5 * HOUR

/** What was told by a kind that left five hours ago, or without one, and by two others since. */
const waited = (each: number, sinceThen: number, former?: string): readonly EventByDay[] => {
  return [
    known(['crane', 'waited', 'Grain'], until(0, sinceThen, 5), lately),
    known(['crane', 'waited', 'Coal'], until(0, sinceThen, 5), lately),
    {
      ...known(
        former === undefined ? ['crane', 'waited'] : ['crane', 'waited', former],
        // As many on every day before.
        { ...until(5, each), days: ferry.course(24 * each, 10 * each).days },
        LONG_AGO,
      ),
      leftAt: lately,
    },
  ]
}

const names = {
  names: [
    {
      name: 'Cranes that waited',
      events: [['crane', 'waited']] as const,
      means: 'A crane had nothing to lift.',
      more: 'bad' as const,
    },
  ],
  groups: [
    {
      name: 'Cranes',
      means: 'How the cranes do.',
      holds: ['Cranes that waited'],
      total: ['Cranes that waited'],
    },
  ],
}

const thereWith = (daily: readonly EventByDay[]) => ferry.thereWith({ daily, names })

const newsOf = (daily: readonly EventByDay[]) =>
  ShortNews.of(Happenings.of('ferry', thereWith(daily), 1, ferry.clock))?.events ?? []

const pageOf = (daily: readonly EventByDay[], ...words: readonly string[]) =>
  HappenedEventPage.of('ferry', thereWith(daily), words, 1, ferry.clock)

// docs/specs/006-counting/changes.md, "What is compared"
describe('what is told by its kinds since a moment', () => {
  it('did not change where all of it came as often, and none of its kinds did', () => {
    expect(newsOf(waited(20, 10))).toEqual([])
    const { groups } = HappenedPage.of('ferry', thereWith(waited(20, 10)), 1, ferry.clock)
    expect(groups).toMatchObject([{ name: 'Cranes', now: 480, was: 480 }])
  })

  it.each([undefined, 'Tin'])('is held against the time before by all of them: %j', (former) => {
    expect(newsOf(waited(20, 200, former))).toMatchObject([
      {
        name: 'Cranes that waited',
        at: 'crane/waited',
        now: 2380,
        beside: { now: 2380, was: 480 },
      },
    ])
  })

  it('goes by its kinds once those were told the day before as well', () => {
    const since = ferry.now - 40 * HOUR
    const tin = known(['crane', 'waited', 'Tin'], until(40, 10), LONG_AGO)
    const coal = ferry.hourly(
      ...Array.from({ length: 17 }, () => 10),
      ...Array.from({ length: 24 }, () => 200),
    )
    const daily = [known(['crane', 'waited', 'Coal'], coal, since), { ...tin, leftAt: since }]

    expect(newsOf(daily).map(({ at }) => at)).toEqual(['crane/waited/Coal', 'crane/waited/Tin'])
  })

  it('is no news where nobody has a name for all of it', () => {
    const daily = waited(20, 200)
    const there = ferry.thereWith({ daily, names: { names: [], groups: [] } })

    expect(Happenings.of('ferry', there, 1, ferry.clock).changed).toEqual([])
  })

  it('has a page for all of it, and those of its kinds say since when they are told', () => {
    const [whole, kind] = [
      pageOf(waited(20, 60, 'Tin'), 'crane', 'waited'),
      pageOf(waited(20, 60), 'crane', 'waited', 'Grain'),
    ]
    expect(Wording.text(whole?.says ?? [])).toBe('Cranes that waited, twice as often.')
    expect(whole?.each).toHaveLength(24)
    expect(whole?.ask).toBeNull()
    expect(Wording.text(whole?.until ?? [])).toBe('All of its kinds together. Counted until now.')
    expect(whole?.who).toMatchObject([{ doer: 'person', now: 980 }])
    expect(Wording.text(kind?.says ?? [])).toContain('so the day before is not known')
  })

  it('says so of a kind that was told already', () => {
    const old = known(['crane', 'waited', 'Coal'], until(0, 9), LONG_AGO)
    const daily = [old, ...waited(20, 60, 'Tin').slice(2)]

    expect(Wording.text(pageOf(daily, 'crane', 'waited', 'Coal')?.says ?? [])).toContain(
      'It is told by other kinds since 09:00, so the day before is not known.',
    )
  })

  it('says nothing of a kind that is not told any more', () => {
    const tin = known(['crane', 'waited', 'Tin'], until(24, 20), LONG_AGO)
    const daily = [...waited(20, 60).slice(0, 2), { ...tin, leftAt: ferry.now - 24 * HOUR }]
    const page = pageOf(daily, 'crane', 'waited', 'Tin')

    expect(page?.times[0]).toMatchObject({ now: 0, was: null })
  })

  it('is no change where it is not told any more, by any kind', () => {
    const gone = waited(20, 0, 'Tin').slice(2)

    expect(newsOf(gone)).toEqual([])
  })

  it('goes by itself where it is a page of a site, for another one that is gone is no other word for it', () => {
    const page = (path: string, course: ReturnType<typeof until>) =>
      known(['visit', 'page', path], course, LONG_AGO)
    const daily = [page('/docks/', until(0, 9)), { ...page('/old/', until(5, 9)), leftAt: lately }]

    expect(Wording.text(pageOf(daily, 'visit', 'page', '/docks/')?.says ?? [])).toContain(
      'as many as the day before',
    )
  })
})

describe('what comes seldom', () => {
  const seldom = ferry.hourly(...Array.from({ length: 5 }, () => 12))

  it('came not once the day before, where it could be told then', () => {
    expect(newsOf([known(['crane', 'waited', 'Ore'], seldom, LONG_AGO)])).toMatchObject([
      { now: 60, beside: { now: 60, was: 0 }, how: 'And not once before' },
    ])
    const week = Happenings.of(
      'ferry',
      thereWith([known(['crane', 'waited', 'Ore'], seldom, LONG_AGO)]),
      7,
      ferry.clock,
    )
    expect(week.changed).toMatchObject([{ counts: { now: 60, was: 0 } }])
  })

  it('is held against nothing while nobody wrote down since when it can be told', () => {
    expect(newsOf([ferry.event(['crane', 'waited', 'Ore'], seldom)])).toEqual([])
  })
})
