import { describe, expect, it } from 'vitest'
import {
  asleep,
  at,
  course,
  event,
  hourly,
  inWeeks,
  lost,
  clock,
  opened,
  problemsAt,
  sent,
  thereWith,
  today,
  type ThereGiven,
} from './ferry.ts'
import { HappenedEventPage } from './happened-event-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const pageOf = (words: readonly string[], there: ThereGiven = {}, span: DaysOfPage = 7) =>
  HappenedEventPage.of('ferry', thereWith(there), words, span, clock)

const thenOf = (...hours: readonly number[]) =>
  HappenedEventPage.of(
    'ferry',
    thereWith({
      began: at('2026-11-26T05:00'),
      daily: [event(asleep.event, hourly(...hours))],
    }),
    ['send', 'fail', 'asleep'],
    1,
    clock,
  )

// docs/specs/004-interface-design/pages.md, "The page of one event"
describe('the page of one event', () => {
  it('tells an agent how often it came, since when that changed, and what comes beside it', () => {
    const page = pageOf(['send', 'fail', 'asleep'])

    expect(page && PageText.ofHappenedEvent(page)).toBe(
      `# The receiver was asleep, 6.1 times as often.

The other machine did not wake up. More of it is bad news.
This event alone. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

## In each time

- 24 hours: 43, was 43, as often as before
- 7 days: 159, was 26, 6.1 times as often
- 30 days: 251, was 118, 2.1 times as often
- A year: 371

## What is known

- event: send/fail/asleep
- worse: It began on 23 November, when 2.8.0 came out.
- At most 44 on one day, 25 November, and 7.9 a day on average.
- why: ferry/2026-11-23/happened/send/fail/asleep

## Who did it

- People: 159, was 26, 6.1 times as often

## What came out

- 2.7.0: 25 days ago
- 2.8.0: 3 days ago

## Sending

- Files sent: 793, was 793, as often as before
- Sends that failed: 224, was 91, 2.5 times as often
- the receiver was asleep: 159, was 26, 6.1 times as often
`,
    )
  })

  it('says both counts of what did not change, and asks after the last day with any', () => {
    const rare = event(lost.event, course(0, ...Array.from({ length: 30 }, () => 2), 0, 1, 0))
    const page = pageOf(['send', 'fail', 'lost'], { daily: [sent, rare] })

    expect(page && Wording.text(page.says)).toBe(
      'Send fail lost, 9 times in 7 days, 31 % fewer than the 7 days before.',
    )
    expect(page).toMatchObject({ story: null, ask: '2026-11-25/happened/send/fail/lost' })
    expect(page && Wording.text(page.below)).toBe('More of it is bad news.')
  })

  it('has less to say of something that began today, and that nobody named', () => {
    const page = pageOf(['page', 'open'], {
      daily: [event(['page', 'open'], course(0, 1200))],
      names: { names: [], groups: [] },
      since: today,
    })

    expect(page).toMatchObject({
      each: [1200],
      swing: null,
      ask: '2026-11-26/happened/page/open',
      releases: [],
    })
    expect(page && [page.says, page.below, page.until].map(Wording.text)).toEqual([
      'Page open, 1,200 times today.',
      '',
      'This event alone. Whether that is more than usual is known from 10 December on. Days are in UTC.',
    ])
    expect(page && PageText.ofHappenedEvent(page)).toContain(
      '- why: ferry/2026-11-26/happened/page/open',
    )
  })

  it('says of a page of a site where that is, and which share of all pages', () => {
    const daily = [
      event(['visit', 'page', '/docks/'], course(30)),
      event(['visit', 'page', '/'], course(10)),
    ]
    const page = pageOf(['visit', 'page', '/docks/'], {
      daily,
      names: { names: [], groups: [] },
    })

    expect(page && Wording.text(page.below)).toBe('People opened /docks/.')
    expect(page?.shares).toEqual([{ group: 'Pages opened', says: '75 %' }])
    expect(page && PageText.ofHappenedEvent(page)).toContain('- 75 % of Pages opened\n')
  })

  it('tells what the news does of a young one, and not twice in which hour most of it came', () => {
    const once = thenOf(1, 1, 1, 40, 1, 1, 1, 1, 1, 1)
    const steady = thenOf(...Array.from({ length: 10 }, () => 4))

    expect(once && PageText.ofHappenedEvent(once)).toContain(
      '- went wrong: 40 of them came from 08:00 to 09:00.\n',
    )
    expect(once?.swing).toBeNull()
    expect(steady && PageText.ofHappenedEvent(steady)).toContain('- went wrong\n- At most 4 in')
  })

  it('says of what did not come that it did not', () => {
    const page = pageOf(['send', 'fail', 'lost'], {
      daily: [sent, event(lost.event, course(3, ...Array.from({ length: 20 }, () => 0)))],
    })

    expect(page && Wording.text(page.says)).toBe('Send fail lost, not once in 7 days.')
  })

  it('names seven of its group, and counts the others', () => {
    const daily = Array.from({ length: 9 }, (_, nth) =>
      event(['page', 'open', `${nth}`], course(10 + nth)),
    )
    const page = pageOf(['page', 'open', '0'], { daily, names: { names: [], groups: [] } })

    expect(page?.beside[0]?.holds).toHaveLength(7)
    expect(page && PageText.ofHappenedEvent(page)).toContain('- 2 others came as well.')
    expect(page?.swing && Wording.text(page.swing)).toBe(
      'At most 10 on one day, 25 November, and 10 a day on average.',
    )
  })

  it.each([
    [12, null, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']],
    [13, '6 others came as well.', ['13', '12', '11', '10', '9', '8', '7']],
  ])(
    'has the order of its makers in a group of %i, as the page of that has',
    (many, more, shown) => {
      const daily = Array.from({ length: many }, (_, nth) =>
        event(['page', 'open', `${nth + 1}`], course(10 + nth)),
      )
      const names = daily.map(({ event: its }) => ({
        events: [its],
        name: String(its[2]),
        means: 'It was opened.',
      }))
      const group = { name: 'Pages', means: 'Which page?', holds: names.map(({ name }) => name) }
      const page = pageOf(['page', 'open', '1'], { daily, names: { names, groups: [group] } })

      const [beside] = page?.beside ?? []
      expect(beside?.holds.map(({ name }) => name)).toEqual(shown)
      expect(beside?.more ? Wording.text(beside.more) : null).toBe(more)
    },
  )

  it('is not there for what did not come', () => {
    expect(pageOf(['send', 'gone'])).toBeNull()
    expect(pageOf(['link', 'open', 'twice'])).toBeNull()
    expect(pageOf(opened.event.map(String))).not.toBeNull()
    expect(pageOf(asleep.event.map(String), { daily: [] })).toBeNull()
  })

  it('is there for all kinds of something together, where its makers have a name for that', () => {
    const page = pageOf(['send', 'fail'])

    expect(page).toMatchObject({ name: 'Sends that failed', at: 'send/fail', ask: null })
    expect(page?.times[0]?.now).toBe(
      ['asleep', 'lost'].reduce(
        (sum, kind) => sum + Number(pageOf(['send', 'fail', kind])?.times[0]?.now),
        0,
      ),
    )
  })

  it('names the problems that began on the day on which it changed', () => {
    const page = pageOf(['send', 'fail', 'asleep'], { problems: problemsAt('2026-11-23T10:00') })

    expect(page && PageText.ofHappenedEvent(page)).toContain(
      '- began that day: ferry/37, The other machine does not answer.\n',
    )
  })

  it('goes by the week in a year, and still leads to the last day on which it came', () => {
    const daily = [inWeeks(sent, 700, 900, 400)]
    const page = pageOf(['send', 'start'], { daily, since: today - 800 }, 365)

    expect(Wording.text(page?.says ?? [])).toBe('Files sent, 36,300 times in a year.')
    expect(Wording.text(page?.swing ?? [])).toBe(
      'At most 900 in one week, from 13 November on, and 704 a week on average.',
    )
    expect(page?.ask).toBe('2026-11-26/happened/send/start')
    const gone = event(sent.event, course(9, ...Array.from({ length: 60 }, () => 0)))
    expect(pageOf(['send', 'start'], { daily: [gone] })?.ask).toBeNull()
  })
})
