import { Course, type SpanOfDays } from '@reflex/counting'
import type { EventByDay, HappenedThere } from '@reflex/ledger'
import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { HappenedPage } from './happened-page.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const now = Date.parse('2026-11-26T14:20Z')
const at = (moment: string) => Date.parse(`${moment}Z`)

/** So many on each of the last 60 days, of which these are the last, and half of a day until this hour. */
const course = (before: number, ...last: readonly number[]): Course => {
  const days = [...Array.from({ length: Course.days - last.length }, () => before), ...last]
  const half = (ago: number) => (days.at(-1 - ago) ?? 0) / 2
  return { days, untilHour: { 0: days.at(-1) ?? 0, 1: half(1), 7: half(7), 30: half(30) } }
}

const NOTHING = course(0)

const event = (
  words: EventByDay['event'],
  person: Course,
  pipeline = NOTHING,
  agent = NOTHING,
): EventByDay => ({ event: words, by: { person, pipeline, agent } })

const asleep = event(['send', 'fail', 'asleep'], course(4, 40, 42, 44, 21))
const lost = event(['send', 'fail', 'lost'], course(10, 5))
const sent = event(['send', 'start'], course(100, 50), course(20, 10), course(2, 1))
const opened = event(['link', 'open'], course(20, 60, 62, 58, 60, 61, 30))
const asked = event(['status', 'ask'], course(10, 90, 95, 45))

const names: EventNames = {
  names: [
    { events: [['send', 'fail']], name: 'Sends that failed', means: 'A send failed.', more: 'bad' },
    {
      events: [asleep.event],
      name: 'the receiver was asleep',
      means: 'The other machine did not wake up.',
    },
    { events: [sent.event], name: 'Files sent', means: 'A file was sent.', more: 'good' },
    { events: [opened.event], name: 'Links opened', means: 'A link was opened.', more: 'good' },
  ],
  groups: [
    {
      name: 'Sending',
      means: 'Does it arrive?',
      holds: ['Files sent', 'Sends that failed', 'the receiver was asleep'],
      total: ['Files sent'],
    },
  ],
}

const versions = [
  { name: '2.7.0', cameOut: at('2026-11-01T10:00') },
  { name: '2.8.0', cameOut: at('2026-11-23T09:00') },
]

const pageOf = (there: Partial<HappenedThere> = {}, span: SpanOfDays = 7) =>
  HappenedPage.of(
    'ferry',
    { daily: [sent, asleep, lost, opened, asked], names, versions, ...there },
    span,
    now,
  )
const saysOf = (page: HappenedPage) => [Wording.text(page.says), Wording.text(page.below)]

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('the page of what happens', () => {
  it('tells an agent what changed, what is new, what happens and who did it', () => {
    const paid = event(['plan', 'take'], course(0, 8, 9))

    expect(PageText.ofHappened(pageOf({ daily: [sent, asleep, lost, opened, asked, paid] }))).toBe(
      `# One thing got worse, and one got better.

In the last 7 days, beside the 7 before. One other changed, neither good nor bad.
Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

## All together

- Today: 171, was 170, 1 % more often
- 7 days: 1,655, was 1,079, 53 % more often
- 30 days: 5,473, was 4,897, 12 % more often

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

## What happens here

- Sending: 793, was 793, as often as before. It counts Files sent only.
- In no group: 638, was 195, 3.3 times as often.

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
    expect(sending?.silent).toBe(1)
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
    const page = pageOf({ daily: [young] })

    expect(saysOf(page)).toEqual([
      'It is too early to say what changed.',
      'That takes more than 14 days, and the first event came on 15 November.',
    ])
    expect(page).toMatchObject({ changed: [], fresh: null, groups: [{ was: null, says: '630' }] })
    expect(page.times.map(({ says }) => says)).toEqual(['90', '630', '1,080'])
    expect(pageOf({ daily: [] })).toMatchObject({ times: [], groups: [], who: [] })
    expect(pageOf({ daily: [asked] }).who.map(({ name }) => name)).toEqual(['Persons'])
    expect(saysOf(pageOf({ daily: [] }))).toEqual([
      'Nothing happened yet.',
      'No event came in the last 60 days.',
    ])
  })
})
