import type { HappenedThere } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import * as ferry from './ferry.ts'
import { HappenedText } from './happened-text.ts'
import { Happenings } from './happenings.ts'
import { ShortNews } from './short-news.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

/** What changed in a project that began 33 hours ago, of which the last ten have the same ones of the day before. */
const newsOf = (
  before: number,
  lately: number,
  more: Partial<HappenedThere> = {},
  clock = ferry.clock,
) =>
  ShortNews.of(
    Happenings.of(
      'ferry',
      ferry.thereWith({
        began: clock.now - 33 * HOUR,
        ...more,
        daily: [
          ferry.event(
            ['send', 'fail', 'asleep'],
            ferry.hourly(...Array.from({ length: 34 }, (_, nth) => (nth < 10 ? before : lately))),
          ),
        ],
      }),
      1,
      clock,
    ),
  )

const news = newsOf(40, 8)

const binges = (visitors: number) =>
  newsOf(40, 8, {
    counts: 'visitors',
    people: { counts: 'visitors', course: ferry.course(visitors) },
  })?.events.length

// docs/specs/004-interface-design/parts.md, "What changed"
describe('what changed while some hours of the day before are not known', () => {
  it('stands beside those that are, and never beside a none that nobody saw', () => {
    expect(news?.events).toMatchObject([
      {
        now: 192,
        beside: { now: 72, was: 360, since: 'since 06:00' },
        was: '72 since 06:00, was 360',
        how: '80 % less often',
      },
    ])
  })

  it('says both counts of so few that a share says nothing', () => {
    expect(newsOf(2, 0)?.events).toMatchObject([
      { now: 0, was: '0 since 06:00, was 18', how: '0, was 18' },
    ])
  })

  it('says with which version it began, for its counts have a since of their own', () => {
    const cameOut = ferry.now - (ferry.now % HOUR) - 8 * HOUR
    const [asleep] = newsOf(40, 8, { versions: [{ name: '2.8.1', cameOut }] })?.events ?? []

    expect(asleep && Wording.text(asleep.since)).toBe('it began with 2.8.1')
  })

  it('says that it began yesterday', () => {
    const clock = Clock.at(ferry.at('2026-11-26T03:20'), 'UTC')
    const [asleep] = newsOf(40, 8, {}, clock)?.events ?? []

    expect(asleep && Wording.text(asleep.since)).toBe('it began yesterday at 19:00')
  })

  it('names nothing that one visitor did over and over', () => {
    expect([binges(1), binges(400)]).toEqual([0, 1])
  })

  it('is told to an agent with both', () => {
    expect(HappenedText.inShort('ferry', news)).toContain(
      '- better: The receiver was asleep: 192, 72 since 06:00, was 360, 80 % less often, it began at 06:00',
    )
  })
})
