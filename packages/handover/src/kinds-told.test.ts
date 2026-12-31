import type { Course } from '@reflex/counting'
import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { clock, event, hourly, now, thereWith, today, type ThereGiven } from './ferry.ts'
import { HappenedEventPage } from './happened-event-page.ts'
import { HappenedPage } from './happened-page.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const COMMIT = 'c0ffee'.padEnd(40, '0')

const names: EventNames = {
  names: [
    {
      events: [['job', 'wait']],
      name: 'Jobs waited · [type]',
      means: '[type] had to wait.',
      more: 'bad',
    },
    {
      events: [['job', 'wait']],
      name: 'Jobs waited',
      means: 'A job had to wait.',
      more: 'bad',
      lasts: 'In line',
    },
    { events: [['trip', 'stop']], name: 'Trips broken off: [type]', means: '[type].', more: 'bad' },
    { events: [['trip', 'start']], name: 'Trips begun', means: 'One began.', more: 'good' },
  ],
  groups: [
    { name: 'Work', means: 'Does it wait?', holds: ['Jobs waited'] },
    { name: 'Trips', means: 'How many?', holds: ['Trips begun'], called: ['trip', 'trips'] },
  ],
}

const since = (...counts: readonly number[]) =>
  hourly(...Array.from({ length: 5 }, () => 0), ...counts)

const pageOf = (daily: ThereGiven['daily'] = [], more: ThereGiven = {}) => {
  const there = thereWith({ daily, names, since: today, versions: [], ...more })
  return HappenedPage.of(
    'ferry',
    { ...there, counts: { group: 'Trips', called: ['trip', 'trips'] } },
    1,
    clock,
  )
}

const begun = event(['trip', 'start'], since(20, 20, 20, 20, 20, 20))
const early = event(['trip', 'stop', 'BeforeTheQuay'], since(0, 0, 0, 9, 0, 0))
const late = event(['trip', 'stop', 'later'], since(1, 1, 1, 0, 0, 0))
const tests = event(['job', 'wait', 'Tests'], since(9, 9, 9, 9, 9, 9))
const drawings = event(['job', 'wait', 'Drawings'], since(3, 3, 3, 3, 3, 3))

// docs/specs/004-interface-design/pages.md, "The page of what happens"
/** Where somebody asks why trips were put off in a project of so many days. */
const askOf = (course: Course, age = 2) =>
  pageOf([event(['trip', 'stop', 'later'], course)], {
    since: today - age,
    hoursKeptSince: now - 10 * 3_600_000,
  }).lead?.ask

describe('the kinds of one thing', () => {
  it('are told as that thing, with what it is made of in words that people write', () => {
    const { lead } = pageOf([begun, early, late])

    expect(lead && [lead.says, lead.began].map(Wording.text)).toEqual([
      'Trips broken off, 12 times.',
      '9 of them came from 12:00 to 13:00. Before the quay 9, Later 3.',
    ])
    expect(lead?.events).toEqual(['trip/stop/BeforeTheQuay', 'trip/stop/later'])
    expect(lead?.means).toBeNull()
  })

  it('that were only late come after what never got done, however often they came', () => {
    const { lead, also, wrong } = pageOf([begun, tests, drawings, early, late])

    expect(lead?.name).toBe('Trips broken off')
    expect(wrong.map(({ name, at, means }) => [name, at, means])).toEqual([
      ['Jobs waited', 'Work', 'A job had to wait.'],
    ])
    expect(also).toEqual([])
  })

  it('say of how many it went wrong, and from when on anybody knows whether that is usual', () => {
    expect(Wording.text(pageOf([begun, early, late]).below)).toBe(
      'About one to every 10 trips. Whether that is more than usual is known from 27 November, 06:00 on. 120 trips in the first 15 hours.',
    )
  })

  it('that are told by other words by now did not come "none"', () => {
    const [waited, others] = [
      event(['job', 'halt', 'Tests'], hourly(9, ...Array.from({ length: 24 }, () => 0))),
      event(['job', 'halt', 'Drawings'], hourly(4, ...Array.from({ length: 24 }, () => 0))),
    ]
    const sumOf = (leftAt: number | null) =>
      pageOf([begun, ...[waited, others].map((one) => ({ ...one, leftAt }))], {
        since: today - 5,
      }).groups.find(({ name }) => name === 'Everything else')

    expect(sumOf(null)).toMatchObject({ now: 0, was: 13, isQuiet: false })
    expect(sumOf(now - 24 * 3_600_000)).toMatchObject({ now: 0, was: null, isQuiet: true })
  })

  it('lead to why of the day on which more of it came', () => {
    const steady = hourly(...Array.from({ length: 46 }, () => 2))
    expect(askOf(steady)).toBe('2026-11-25/happened/trip/stop/later')
    expect(askOf(hourly(0, 0, 0, 40))).toBe('2026-11-26/happened/trip/stop/later')
    expect(askOf(steady, 0)).toBeNull()
    const before = pageOf([event(['trip', 'stop', 'later'], steady)], { since: today })
    expect(PageText.ofHappened(before)).not.toContain('to find out why')
  })

  it('say what became of them, on their own page as well', () => {
    const [stopped, sailed] = [
      event(['trip', 'stop', 'later'], hourly(20)),
      event(['trip', 'sail'], hourly(18)),
    ]
    const there = {
      ...thereWith({ since: today }),
      daily: [stopped, sailed],
      names: {
        groups: [],
        names: [
          {
            events: [['trip', 'stop']],
            name: 'Trips that stopped',
            means: 'A trip stopped.',
            more: 'bad',
            became: { name: 'Trips that sailed', says: 'sailed after all' },
          },
          {
            events: [['trip', 'stop', 'later']],
            name: 'Trips put off',
            means: 'A trip was put off.',
            more: 'bad',
            became: { name: 'Trips that sailed', says: 'sailed after all' },
          },
          { events: [['trip', 'sail']], name: 'Trips that sailed', means: 'It sailed.' },
        ],
      },
    } as const
    const became = 'All but 2 of them sailed after all.'

    expect(Wording.text(HappenedPage.of('ferry', there, 1, clock).below)).toContain(became)
    const page = HappenedEventPage.of('ferry', there, ['trip', 'stop', 'later'], 1, clock)
    expect(Wording.text(page?.below ?? [])).toContain(became)
  })

  it('that changed say since when, where only a commit could name the version', () => {
    const cameOut = Date.parse('2026-11-23T09:00Z')
    const there = thereWith({ versions: [{ name: COMMIT, cameOut }] })
    const { lead } = HappenedPage.of('ferry', there, 7, clock)

    expect(lead && [lead.began, lead.since].map(Wording.text)).toEqual([
      'It began on 23 November, when a new version came out.',
      'since 23 November',
    ])
  })

  it('say that a version came out then, and not by which commit', () => {
    const versions = [{ name: COMMIT, cameOut: Date.parse('2026-11-26T12:10Z') }]

    expect(Wording.text(pageOf([begun, early, late], { versions }).lead?.began ?? [])).toMatch(
      /^9 of them came from 12:00 to 13:00, around the time that a new version came out\./,
    )
  })
})
