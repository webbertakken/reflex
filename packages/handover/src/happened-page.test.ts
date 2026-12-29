import type { Course } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import {
  asked,
  asleep,
  at,
  course,
  event,
  inWeeks,
  lost,
  names,
  now,
  opened,
  problemsAt,
  sent,
  thereWith,
  today,
  versions,
} from './ferry.ts'
import { HappenedPage } from './happened-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const pageOf = (there: Partial<HappenedThere> = {}, span: DaysOfPage = 7) =>
  HappenedPage.of('ferry', thereWith(there), span, now)
const saysOf = (page: HappenedPage) => [Wording.text(page.says), Wording.text(page.below)]

const namesAt = (since: number) => pageOf({ since }).times.map(({ name }) => name)

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('the page of what happens', () => {
  it('tells an agent what changed, what is new, what happens and who did it', () => {
    const paid = event(['plan', 'take'], course(0, 8, 9))

    expect(PageText.ofHappened(pageOf({ daily: [sent, asleep, lost, opened, asked, paid] }))).toBe(
      `# One thing got worse, and one got better.

In the last 7 days, beside the 7 before. One other changed, neither good nor bad.
All events together. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

## All together

- Today: 171, was 170, 1 % more often
- 7 days: 1,655, was 1,079, 53 % more often
- 30 days: 5,473, was 4,897, 12 % more often
- A year: 10,453

## What changed

- worse: The receiver was asleep, 6.1 times as often.
  - event: send/fail/asleep
  - counted: 159, was 26, 6.1 times as often
  - It began on 23 November, when 2.8.0 came out.
- better: Links opened, 2.7 times as often.
  - event: link/open
  - counted: 351, was 130, 2.7 times as often
  - It began on 21 November. No version came out then.
- neither: Status ask, 4.2 times as often.
  - event: status/ask
  - counted: 270, was 65, 4.2 times as often
  - It began on 24 November. No version came out then.

## What is new

- 1 event only began in these 14 days.
- plan take: 17, was 0
  - event: plan/take

## What happens here

- Sending: 793, was 793, as often as before. It counts Files sent only.
- In no group: 638, was 195, 3.3 times as often.

## What happens most

- Files sent: 793, was 793, as often as before
- Links opened: 351, was 130, 2.7 times as often
- status ask: 270, was 65, 4.2 times as often
- the receiver was asleep: 159, was 26, 6.1 times as often
- send fail lost: 65, was 65, as often as before
- plan take: 17, was 0

## What goes wrong most

- the receiver was asleep: 159, was 26, 6.1 times as often
- send fail lost: 65, was 65, as often as before

## Who did it

- Persons: 1,512, was 936, 62 % more often
- Pipelines: 130, was 130, as often as before
- Agents: 13, was 13, as often as before
`,
    )
  })

  it('says in its first sentence how many got worse and better, and in the next what else changed', () => {
    const seven = 'In the last 7 days, beside the 7 before.'
    const other = `${seven} One other changed, neither good nor bad.`

    expect(saysOf(pageOf({ daily: [sent, asked] }))).toEqual([
      'One thing changed more than usual.',
      seven,
    ])
    expect(saysOf(pageOf({ daily: [sent, asleep, asked] }))).toEqual([
      'One thing got worse, and nothing got better.',
      other,
    ])
    expect(saysOf(pageOf({ daily: [sent, opened] }))).toEqual([
      'One thing got better, and nothing got worse.',
      seven,
    ])
    expect(saysOf(pageOf({ daily: [sent] }))).toEqual(['Nothing changed more than usual.', seven])
  })

  it('takes something that got rarer for good or bad as its makers say', () => {
    const [mended, forgotten] = [
      event(asleep.event, course(100, 1, 0, 1, 0)),
      event(opened.event, course(100, 1, 0, 1, 0)),
    ]

    expect(pageOf({ daily: [mended, forgotten] }).changed.map((one) => one.verdict)).toEqual([
      'worse',
      'better',
    ])
  })

  it('says only the counts of a few', () => {
    const [first] = pageOf({
      daily: [
        sent,
        event(asleep.event, course(0, 1, ...Array.from({ length: 48 }, () => 0), 4, 4, 4, 3)),
      ],
    }).changed

    expect(first && Wording.text(first.says)).toBe('The receiver was asleep: 15, was 0.')
  })

  it('counts the versions when more than one came out as a change began', () => {
    const more = [...versions, { name: '2.8.1', cameOut: at('2026-11-23T11:00') }]
    const [first] = pageOf({ versions: more }).changed

    expect(first && Wording.text(first.began)).toBe(
      'It began on 23 November, when 2 versions came out.',
    )
  })

  it('is about today when that is asked for', () => {
    const page = pageOf({ daily: [sent, event(asleep.event, course(4, 60))] }, 1)

    expect(saysOf(page)).toEqual([
      'One thing got worse, and nothing got better.',
      'Today, beside yesterday.',
    ])
    expect(page.changed.map(({ began }) => Wording.text(began))).toEqual([
      'It began today. No version came out then.',
    ])
  })

  it('has what is new by name, the most frequent first, and leaves out what came only before', () => {
    const [few, many, before] = [
      event(['plan', 'take'], course(0, 2)),
      event(['plan', 'leave'], course(0, 9)),
      event(['plan', 'ask'], course(0, 9, 0, 0, 0, 0, 0, 0, 0)),
    ]
    const { fresh } = pageOf({ daily: [sent, few, many, before] })

    expect(fresh && Wording.text(fresh.says)).toBe('2 events only began in these 14 days.')
    expect(fresh?.events.map(({ name, at: address, says }) => [name, address, says])).toEqual([
      ['plan leave', 'plan/leave', '9, was 0'],
      ['plan take', 'plan/take', '2, was 0'],
    ])
    const without = pageOf({ daily: [sent] })
    expect(without.fresh).toBeNull()
    expect(PageText.ofHappened(without)).not.toContain('## What is new')
    const month = pageOf({ daily: [sent, few] }, 30).fresh
    expect(month && Wording.text(month.says)).toBe('1 event only began in these 30 days.')
  })

  it('has what came of each group, the most frequent first, and how many did not', () => {
    const gone = event(
      ['send', 'fail', 'size'],
      course(0, 5, ...Array.from({ length: 20 }, () => 0)),
    )
    const [sending] = pageOf({
      daily: [sent, asleep, gone],
      names: {
        names: [
          ...names.names,
          { events: [gone.event], name: 'Too large', means: 'The file was too large.' },
        ],
        groups: names.groups.map(({ name, means, holds }) => ({
          name,
          means,
          holds: [...holds, 'Too large'],
        })),
      },
    }).groups

    expect(sending?.counts).toBeNull()
    expect(sending?.now).toBe(793 + 159)
    expect(sending?.silent).toEqual(['Too large'])
    expect(sending?.changed).toEqual(['worse'])
    expect(
      sending?.holds.map(({ name, at: address, verdict }) => [name, address, verdict]),
    ).toEqual([
      ['Files sent', 'send/start', null],
      ['Sends that failed', null, null],
      ['the receiver was asleep', 'send/fail/asleep', 'worse'],
    ])
  })

  it('calls a category by its own word, for another may differ from it by a capital alone', () => {
    const [one, other] = [event(['visit', 'page'], course(3)), event(['Visit', 'Began'], course(3))]
    const page = pageOf({ daily: [one, other], names: { names: [], groups: [] } })

    expect(page.groups.map(({ name }) => name)).toEqual(['visit', 'Visit'])
  })

  it('compares nothing while the days before are missing', () => {
    const young = event(sent.event, course(0, ...Array.from({ length: 12 }, () => 90)))
    const page = pageOf({ daily: [young], since: today - 11 })

    expect(saysOf(page)).toEqual([
      '630 things happened in the last 7 days.',
      'It is too early to say what changed: 7 days can be compared from 29 November on.',
    ])
    expect(page).toMatchObject({ changed: [], fresh: null, groups: [{ was: null, says: '630' }] })
    expect(page.times.map(({ says }) => says)).toEqual([
      '90, was 45, twice as often',
      '630',
      '1,080',
    ])
    expect(pageOf({ daily: [], since: null })).toMatchObject({ times: [], groups: [], who: [] })
    expect(pageOf({ daily: [asked] }).who.map(({ name }) => name)).toEqual(['Persons'])
    expect(saysOf(pageOf({ daily: [] }))).toEqual([
      'Nothing happened yet.',
      'No event came in the last year.',
    ])
  })

  it('holds nothing against days of which the first ones are missing, even after that many', () => {
    const young = event(sent.event, course(0, ...Array.from({ length: 40 }, () => 90)))

    const month = pageOf({ daily: [young], since: today - 39 }, 30)
    expect(saysOf(month)).toEqual([
      '2,700 things happened in the last 30 days.',
      'It is too early to say what changed: 30 days can be compared from 17 December on.',
    ])
    expect(month.changed).toEqual([])
  })

  it('offers no time that would only say the same as a shorter one', () => {
    expect(namesAt(today)).toEqual(['Today'])
    expect(namesAt(today - 1)).toEqual(['Today', '7 days'])
    expect(namesAt(today - 6)).toEqual(['Today', '7 days'])
    expect(namesAt(today - 7)).toEqual(['Today', '7 days', '30 days'])
    expect(namesAt(today - 30)).toEqual(['Today', '7 days', '30 days', 'A year'])
  })

  it('says in one line of which groups nothing came, unless something did before', () => {
    const groups = [
      { name: 'Sending', means: 'Does it arrive?', holds: ['Files sent'] },
      { name: 'Links', means: 'Who opens them?', holds: ['Links opened'] },
      { name: 'Naps', means: 'Who sleeps?', holds: ['the receiver was asleep'] },
    ]
    const [stopped, longAgo] = [
      event(opened.event, course(0, 40, ...Array.from({ length: 9 }, () => 0))),
      event(asleep.event, course(5, ...Array.from({ length: 20 }, () => 0))),
    ]
    const page = pageOf({ daily: [sent, stopped, longAgo], names: { ...names, groups } })

    expect(page.groups.map(({ name, isQuiet }) => [name, isQuiet])).toEqual([
      ['Sending', false],
      ['Links', false],
      ['Naps', true],
    ])
    expect(PageText.ofHappened(page)).toMatch(/- Links: 0, was 40.*\n- Not in these days: Naps\.\n/)
  })

  it('says since when things happened in a project that is younger than these days', () => {
    const saysAt = (since: number) =>
      Wording.text(pageOf({ daily: [event(sent.event, course(0, 8, 9))], since }).says)

    expect(saysAt(today - 1)).toBe('17 things happened since 25 November.')
    expect(saysAt(today)).toBe('17 things happened today.')
    expect(Wording.text(pageOf({ daily: [sent], since: today }).until)).toBe(
      'All events together. Days are in UTC.',
    )
  })

  it('names the most frequent of what is new, and counts the others', () => {
    const many = Array.from({ length: 14 }, (_, nth) =>
      event(['plan', 'take', `${nth}`], course(0, nth + 1)),
    )
    const { fresh } = pageOf({ daily: [sent, ...many] })

    expect(fresh?.events).toHaveLength(8)
    expect(fresh?.more && Wording.text(fresh.more)).toBe('6 others came as well.')
  })

  it.each([
    [12, 'It counts 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12 only.'],
    [13, 'It counts 13 names of these only.'],
  ])('says of %i names which of them a number counts', (many, says) => {
    const types = Array.from({ length: many }, (_, nth) => `${nth + 1}`)
    const daily = types.map((type) => event(['line', 'follow', type], course(3)))
    const group = { name: 'Lines', means: 'Which line?', holds: types, total: types }
    const page = pageOf({
      daily,
      names: {
        names: daily.map(({ event: its }, nth) => ({
          events: [its],
          name: String(types[nth]),
          means: 'It was followed.',
        })),
        groups: [group],
      },
    })

    expect(PageText.ofHappened(page)).toContain(says)
  })

  it('asks why on the day that a change began, but for the running one', () => {
    expect(pageOf().changed.map(({ since, ask }) => [Wording.text(since), ask])).toEqual([
      ['since 2.8.0', '2026-11-23/happened/send/fail/asleep'],
      ['since 21 November', '2026-11-21/happened/link/open'],
      ['since 24 November', '2026-11-24/happened/status/ask'],
    ])
    const [one] = pageOf({ daily: [sent, event(asleep.event, course(4, 60))] }, 1).changed
    expect(one && [Wording.text(one.since), one.ask]).toEqual(['since today', null])
  })

  it('knows on which days versions came out, and how many when there were more', () => {
    const more = [
      ...versions,
      { name: '2.8.1', cameOut: at('2026-11-23T11:00') },
      { name: '2.8.2', cameOut: at('2026-11-24T11:00') },
      { name: '2.5.0', cameOut: at('2026-10-02T11:00') },
    ]

    expect(pageOf({ versions: more }).releases).toEqual([
      { daysAgo: 25, says: '2.7.0' },
      { daysAgo: 3, says: '2 versions' },
      { daysAgo: 2, says: '2.8.2' },
    ])
  })
})

const changedWith = (...moments: string[]) =>
  pageOf({ problems: problemsAt(...moments) }).changed.map(({ at: event_, problems }) => [
    event_,
    problems.map(({ number }) => number),
  ])

describe('what stands beside a change', () => {
  it('are the problems that began on that day, and on no other', () => {
    expect(
      changedWith('2026-11-22T23:59', '2026-11-23T00:00', '2026-11-23T23:59', '2026-11-24T00:00'),
    ).toEqual([
      ['send/fail/asleep', [38, 39]],
      ['link/open', []],
      ['status/ask', [40]],
    ])
  })

  it('is told to an agent, which can go on from there', () => {
    expect(PageText.ofHappened(pageOf({ problems: problemsAt('2026-11-23T10:00') }))).toContain(`
  - It began on 23 November, when 2.8.0 came out.
  - began that day: ferry/37, The other machine does not answer.
`)
  })
})

const besideOf = (errors: Course, span: DaysOfPage = 7) => pageOf({ errors }, span).beside

const verdictOf = (errors: Course) => besideOf(errors)?.errors.verdict

describe('errors beside what persons did', () => {
  it('are two numbers over the same days', () => {
    const text = PageText.ofHappened(pageOf({ errors: course(4) }))

    expect(text).toContain(`## Errors beside what persons did

- Things that persons did: 1,495, was 936, 60 % more often
- Errors: 28, was 26, 8 % more often

`)
  })

  it('are worse or better only beyond their usual swing', () => {
    expect(verdictOf(course(4))).toBeNull()
    expect(verdictOf(course(4, 40, 42, 44, 21))).toBe('worse')
    expect(verdictOf(course(40, 2, 1, 2, 1, 0, 1, 0))).toBe('better')
    expect(PageText.ofHappened(pageOf({ errors: course(4, 40, 42, 44, 21) }))).toMatch(
      /- Errors: .* often, worse\n/,
    )
  })

  it('are held against nothing in 30 days, for before those nobody knows on which day one came', () => {
    expect(besideOf(course(4), 30)).toMatchObject({
      persons: { was: 4_248 },
      errors: { now: 120, was: null, verdict: null },
    })
    expect(pageOf({ errors: course(4), since: today - 3 }).beside?.errors.was).toBeNull()
  })

  it('are not there without any, nor in a year', () => {
    expect(besideOf(course(0))).toBeNull()
    expect(besideOf(course(4), 365)).toBeNull()
  })
})

describe('a year', () => {
  const year = [inWeeks(sent, 700, 900, 400), inWeeks(opened, 0, 5)]

  it('says how much there was, by the week, and not what changed', () => {
    const page = pageOf(
      { daily: year, since: today - 800, problems: problemsAt('2026-11-23T10:00') },
      365,
    )

    expect(saysOf(page)).toEqual([
      '36,305 things happened in the last year.',
      'Its lines go by the week. What changed is told of fewer days.',
    ])
    expect(page).toMatchObject({ changed: [], fresh: null, releases: [] })
    expect(page.times.at(-1)).toMatchObject({ span: 365, name: 'A year', now: 36_305, was: null })
    expect(page.groups[0]?.days).toHaveLength(52)
    expect(page.groups[0]?.days.slice(-3)).toEqual([700, 900, 400])
  })

  it('is as long as the project is old', () => {
    const page = pageOf({ daily: year, since: today - 15 }, 365)

    expect(Wording.text(page.says)).toMatch(/things happened since 11 November\.$/)
    expect(page.groups[0]?.days).toEqual([700, 900, 400])
  })
})
