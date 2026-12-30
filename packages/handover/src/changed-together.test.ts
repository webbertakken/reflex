import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import * as ferry from './ferry.ts'
import { HappenedPage } from './happened-page.ts'
import { Happenings } from './happenings.ts'
import { ShortNews } from './short-news.ts'
import { Wording } from './wording.ts'

const waited = (kind: string, before: number, now: number) =>
  ferry.event(
    ['crane', 'waited', kind],
    ferry.course(before, ...Array.from({ length: 7 }, () => now)),
  )

const name = (called: string, ...event: readonly [string, string, string?]) => ({
  name: called,
  events: [event] as const,
  means: `${called}, told.`,
  more: 'bad' as const,
})

const whole = name('Cranes that waited', 'crane', 'waited')
const kinds = ['Grain', 'Coal'].map((kind) =>
  name(`Cranes that waited · ${kind}`, 'crane', 'waited', kind),
)

const newsOf = (
  daily: readonly ReturnType<typeof waited>[],
  names: EventNames['names'] = [whole, ...kinds],
) =>
  ShortNews.of(
    Happenings.of(
      'ferry',
      ferry.thereWith({ daily, names: { names, groups: [] } }),
      7,
      Clock.at(ferry.now, 'UTC'),
    ),
  )

const pageOf = (daily: readonly ReturnType<typeof waited>[]) => {
  const there = ferry.thereWith({
    daily: [ferry.sent, ...daily],
    names: { names: [whole, ...kinds], groups: [] },
  })
  return HappenedPage.of('ferry', there, 7, Clock.at(ferry.now, 'UTC'))
}

const shown = (news: ReturnType<typeof newsOf>) =>
  news?.events.map((one) => [one.name, one.verdict, one.at, one.madeOf, one.now])

// docs/specs/004-interface-design/parts.md, "What changed"
describe('kinds of one thing that changed', () => {
  it('open the page of what happens as that thing, and lead to all of them', () => {
    const { lead, wrong } = pageOf([waited('Grain', 10, 60), waited('Coal', 10, 40)])

    expect(lead).toMatchObject({
      name: 'Cranes that waited',
      at: 'crane',
      events: ['crane/waited/Grain', 'crane/waited/Coal'],
      isWrong: true,
    })
    expect(Wording.text(lead?.began ?? [])).toMatch(/ Grain \d+, Coal \d+\.$/)
    expect(wrong).toEqual([])
  })

  it('are told as that thing when all of them went the same way', () => {
    const news = newsOf([waited('Grain', 10, 60), waited('Coal', 10, 40)])

    expect(shown(news)).toEqual([['Cranes that waited', 'worse', null, 'Grain 420, Coal 280', 700]])
    expect(news?.events[0]?.how).toMatch(/times as often$/)
  })

  it('stand by themselves where the whole is told too late to be held against anything', () => {
    // Most of them are of a kind that is told since this week alone.
    const late = ferry.event(['crane', 'waited', 'Ore'], ferry.course(0, 400))
    const news = newsOf([waited('Grain', 10, 60), waited('Coal', 10, 40), late])

    expect(shown(news)).toEqual([
      ['Cranes that waited · Grain', 'worse', 'crane/waited/Grain', null, 420],
      ['Cranes that waited · Coal', 'worse', 'crane/waited/Coal', null, 280],
    ])
  })

  it('stand by themselves when one got worse and another better', () => {
    expect(shown(newsOf([waited('Grain', 10, 60), waited('Coal', 60, 5)]))).toEqual([
      ['Cranes that waited · Grain', 'worse', 'crane/waited/Grain', null, 420],
      ['Cranes that waited · Coal', 'better', 'crane/waited/Coal', null, 35],
    ])
  })

  it('stand by themselves when only one changed, or nobody named the whole', () => {
    expect(shown(newsOf([waited('Grain', 10, 60), waited('Coal', 30, 30)]))).toEqual([
      ['Cranes that waited · Grain', 'worse', 'crane/waited/Grain', null, 420],
    ])
    expect(shown(newsOf([waited('Grain', 10, 60), waited('Coal', 10, 40)], kinds))).toHaveLength(2)
  })
})
