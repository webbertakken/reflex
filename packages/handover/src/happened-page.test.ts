import type { Course } from '@reflex/counting'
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
  clock,
  opened,
  erredAt,
  problemsAt,
  sent,
  thereWith,
  today,
  versions,
  type ThereGiven,
} from './ferry.ts'
import { HappenedPage } from './happened-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { repairedIn } from './night.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const pageOf = (there: ThereGiven = {}, span: DaysOfPage = 7) =>
  HappenedPage.of('ferry', thereWith(there), span, clock)
const saysOf = (page: HappenedPage) => [Wording.text(page.says), Wording.text(page.below)]

const namesAt = (since: number) => pageOf({ since }).times.map(({ name }) => name)

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('the page of what happens', () => {
  it('tells an agent what changed, what is new, what happens and who did it', () => {
    const paid = event(['plan', 'take'], course(0, 8, 9))

    expect(PageText.ofHappened(pageOf({ daily: [sent, asleep, lost, opened, asked, paid] }))).toBe(
      `# The receiver was asleep, 6.1 times as often.

Files sent, 793 times in 7 days, as many as the 7 days before.
How often that was, in each time. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

## In each time

- 24 hours: 43, was 43, as often as before
- 7 days: 159, was 26, 6.1 times as often
- 30 days: 251, was 118, 2.1 times as often
- Since 28 August: 371

## What went wrong

- worse: The receiver was asleep, 6.1 times as often.
  - event: send/fail/asleep
  - counted: 159, was 26, 6.1 times as often
  - It began on 23 November, when 2.8.0 came out.
  - to find out why: reflex why ferry/2026-11-23/happened/send/fail/asleep
- went wrong: Send fail lost, 65 times, as many as the 7 days before.
  - event: send/fail/lost
  - counted: 65, was 65, as often as before
  - to find out why: reflex why ferry/2026-11-25/happened/send/fail/lost

## What changed

- better: Links opened, 2.7 times as often.
  - event: link/open
  - counted: 351, was 130, 2.7 times as often
  - It began on 21 November. No version came out then.
- neither: Status ask, 4.2 times as often.
  - event: status/ask
  - counted: 270, was 65, 4.2 times as often
  - It began on 24 November. No version came out then.

## What is new

- 1 thing only began in these 14 days.
- plan take: 17
  - event: plan/take

## How it is used

- Sending: 793, was 793, as often as before. Does it arrive? It counts Files sent only.
  - Sends that failed: 224
  - the receiver was asleep: 159, worse
- Everything else: 638, was 195, 3.3 times as often.
  - Links opened: 55 %, 351, better
  - status ask: 42 %, 270, changed
  - plan take: 3 %, 17
`,
    )
  })

  it('opens with what got worse, or else better, and says under it how much there was', () => {
    const much = 'Files sent, 793 times in 7 days, as many as the 7 days before.'

    expect(saysOf(pageOf({ daily: [sent, asleep, asked] }))).toEqual([
      'The receiver was asleep, 6.1 times as often.',
      much,
    ])
    expect(saysOf(pageOf({ daily: [sent, opened] }))).toEqual([
      'Links opened, 2.7 times as often.',
      much,
    ])
  })

  it('opens with how much there was when nothing got worse or better', () => {
    const much = 'Files sent, 793 times in 7 days, as many as the 7 days before.'

    expect(saysOf(pageOf({ daily: [sent, asked] }))).toEqual([
      much,
      'One thing changed more than usual.',
    ])
    expect(pageOf({ daily: [sent, asked] })).toMatchObject({
      lead: null,
      also: [{ at: 'status/ask' }],
    })
    expect(saysOf(pageOf({ daily: [sent] }))).toEqual([much, 'Nothing changed more than usual.'])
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

  it('is about the last 24 hours when that is asked for', () => {
    const page = pageOf({ daily: [sent, event(asleep.event, course(4, 60))] }, 1)

    expect(saysOf(page)).toEqual([
      'The receiver was asleep, 16 times as often.',
      'Files sent, 122 times in 24 hours, as many as the day before.',
    ])
    expect(page.changed.map(({ began }) => Wording.text(began))).toEqual([
      'It began at 00:00. No version came out then.',
    ])
  })

  it('has what is new by name, the most frequent first, and leaves out what came only before', () => {
    const [few, many, before] = [
      event(['plan', 'take'], course(0, 2)),
      event(['plan', 'leave'], course(0, 9)),
      event(['plan', 'ask'], course(0, 9, 0, 0, 0, 0, 0, 0, 0)),
    ]
    const { fresh } = pageOf({ daily: [sent, few, many, before] })

    expect(fresh && Wording.text(fresh.says)).toBe('2 things only began in these 14 days.')
    expect(fresh?.events.map(({ name, at: address, says }) => [name, address, says])).toEqual([
      ['plan leave', 'plan/leave', '9'],
      ['plan take', 'plan/take', '2'],
    ])
    const without = pageOf({ daily: [sent] })
    expect(without.fresh).toBeNull()
    expect(PageText.ofHappened(without)).not.toContain('## What is new')
    const month = pageOf({ daily: [sent, few] }, 30).fresh
    expect(month && Wording.text(month.says)).toBe('1 thing only began in these 30 days.')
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

    expect(saysOf(page)).toEqual(['Files sent, 630 times in 7 days.', 'About as many every day.'])
    expect(page).toMatchObject({ changed: [], fresh: null, groups: [{ was: null, says: '630' }] })
    expect(page.times.map(({ says }) => says)).toEqual([
      '135, was 90, 50 % more often',
      '630',
      '1,080',
    ])
    expect(pageOf({ daily: [], since: null })).toMatchObject({ times: [], groups: [], answers: [] })
    expect(saysOf(pageOf({ daily: [] }))).toEqual([
      'ferry has not told yet what people do in it.',
      'The last message came 2 minutes ago. So far they tell how often it ran and what went wrong, and not what somebody did. Nothing is broken: that has to be set up once.',
    ])
    expect(saysOf(pageOf({ daily: [], lastMessage: null }))).toEqual([
      'ferry waits for its first message.',
      'What people do in it stands here by the day, from then on.',
    ])
    expect(PageText.ofHappened(pageOf({ daily: [] }))).toContain(
      '\n## To begin with it\n\nSee to it that Reflex hears what people do in this project, which is ferry there.\n',
    )
    expect(PageText.ofHappened(page)).not.toContain('## To begin with it')
  })

  it('holds nothing against days of which the first ones are missing, even after that many', () => {
    const young = event(sent.event, course(0, ...Array.from({ length: 40 }, () => 90)))

    const month = pageOf({ daily: [young], since: today - 39 }, 30)
    expect(saysOf(month)).toEqual([
      'Files sent, 2,700 times in 30 days.',
      'About as many every day.',
    ])
    expect(month.changed).toEqual([])
  })

  it('offers no time that would only say the same as a shorter one', () => {
    expect(namesAt(today)).toEqual(['24 hours'])
    expect(namesAt(today - 1)).toEqual(['24 hours', 'Since 25 November'])
    expect(namesAt(today - 6)).toEqual(['24 hours', '7 days'])
    expect(namesAt(today - 7)).toEqual(['24 hours', '7 days', 'Since 19 November'])
    expect(namesAt(today - 30)).toEqual(['24 hours', '7 days', '30 days', 'Since 27 October'])
    expect(namesAt(today - 400)).toEqual(['24 hours', '7 days', '30 days', 'A year'])
  })

  it('says of a group of which only something came that it does not count', () => {
    const groups = [
      { name: 'Sending', means: 'Does it arrive?', holds: ['Files sent'] },
      {
        name: 'Links',
        means: 'Who opens them?',
        holds: ['Naps', 'Links opened'],
        total: ['Naps'],
      },
    ]
    const napped = { events: [['nap', 'taken'] as const], name: 'Naps', means: 'It slept.' }
    const page = pageOf({
      daily: [sent, opened],
      names: { names: [...names.names, napped], groups },
    })

    expect(page.groups.map(({ name, isQuiet }) => [name, isQuiet])).toEqual([
      ['Sending', false],
      ['Links', false],
    ])
    expect(page.answers[1]).toMatchObject({ says: '0', of: 'of what it counts', turn: null })
    expect(PageText.ofHappened(page)).toContain(
      '- Links: 0 of what it counts. Who opens them? It counts Naps only.\n  - Links opened: ',
    )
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

  it('says once that nearly all is new while a project is young, and lists nothing as new', () => {
    const began = {
      daily: [event(sent.event, course(0, 60, 60, 60, 60)), event(['plan', 'take'], course(0, 9))],
    }
    const page = pageOf({ ...began, since: today - 3 }, 1)

    expect(Wording.text(page.until)).toMatch(
      / Most of it is new, for this project only began on 23 November\.$/,
    )
    expect(page.fresh).toBeNull()
    expect(Wording.text(pageOf({ ...began, since: today }).until)).not.toContain(
      'Most of it is new',
    )
  })

  it('says nothing else changed where how much there was did', () => {
    const more = event(sent.event, course(100, 110, 108, 111, 109, 110, 112, 55))

    expect(saysOf(pageOf({ daily: [more] }))).toEqual([
      'Files sent, 715 times in 7 days, 10 % more than the 7 days before.',
      'Nothing else changed more than usual.',
    ])
  })

  it('says since when things happened in a project that is younger than these days', () => {
    const saysAt = (since: number) =>
      Wording.text(pageOf({ daily: [event(sent.event, course(0, 8, 9))], since }).says)

    expect(saysAt(today - 1)).toBe('Files sent, 17 times since 25 November.')
    expect(saysAt(today)).toBe('Files sent, 17 times today.')
    expect(Wording.text(pageOf({ daily: [sent], since: today }).until)).toBe(
      'Files sent in each time. Whether that is more than usual is known from 10 December on. Days are in UTC.',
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

  it('asks why on the day that a change began, the running one too', () => {
    expect(pageOf().changed.map(({ since, ask }) => [Wording.text(since), ask])).toEqual([
      ['since 2.8.0', '2026-11-23/happened/send/fail/asleep'],
      ['since 21 November', '2026-11-21/happened/link/open'],
      ['since 24 November', '2026-11-24/happened/status/ask'],
    ])
    const [one] = pageOf({ daily: [sent, event(asleep.event, course(4, 60))] }, 1).changed
    expect(one && [Wording.text(one.since), one.ask]).toEqual([
      'since 00:00',
      '2026-11-26/happened/send/fail/asleep',
    ])
  })

  it('knows on which days versions came out, and how many when there were more', () => {
    const more = [
      ...versions,
      { name: '2.8.1', cameOut: at('2026-11-23T11:00') },
      { name: '2.8.2', cameOut: at('2026-11-24T11:00') },
      { name: '2.5.0', cameOut: at('2026-10-02T11:00') },
    ]

    expect(pageOf({ versions: more }).releases).toEqual([
      { ago: 25, says: '2.7.0' },
      { ago: 3, says: '2 versions' },
      { ago: 2, says: '2.8.2' },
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

const errorsOf = (errors: Course, span: DaysOfPage = 7) => pageOf({ errors }, span).errors

const saidOf = (errors: Course, span?: DaysOfPage) => {
  const page = pageOf({ errors, erred: [erredAt(37, errors)] }, span)
  return page.errors && Wording.text(page.errors.said)
}

/** What such a page opens with where such errors came, and what stands below that. */
const leadWith = (came: Course, runs: number) => {
  const { lead, wrong } = pageOf({ daily: [sent, lost], erred: [erredAt(37, came, { runs })] })
  return { lead: lead?.problem ?? lead?.name, wrong: wrong.map((one) => one.at) }
}

describe('the errors', () => {
  it('are said in one line, what is open apart from what is repaired by now', () => {
    const [open, mended] = [erredAt(37, course(1)), erredAt(38, course(3), { isMended: true })]
    const said = pageOf({ errors: course(4), erred: [open, mended] }).errors?.said ?? []

    expect(Wording.text(said)).toBe(
      'In 7 days: 7 errors, and 21 of what is repaired by now. The 7 days before it was 26.',
    )
    expect(saidOf(course(4, 0, 0, 0, 0, 0, 0, 0))).toBe(
      'No error in 7 days. The 7 days before it was 26.',
    )
  })

  it('are held against nothing in 30 days, for before those nobody knows on which day one came', () => {
    expect(saidOf(course(4), 30)).toBe('In 30 days: 120 errors.')
    const young = pageOf({ errors: course(4), since: today - 3 }).errors?.said ?? []
    expect(Wording.text(young)).not.toContain('before')
  })

  it('of what is repaired by now say what went wrong and on which pages', () => {
    const pages = ['/news/a-storm/', '/', '/tools']
    const page = pageOf({
      errors: course(1),
      erred: [erredAt(37, course(1), { isMended: true, pages })],
    })

    expect(page.errors?.repaired).toMatchObject([{ now: 7, pages: ['A storm', 'Home'] }])
    expect(PageText.ofHappened(page)).toContain(
      '- ferry/37: The other machine does not answer. 7 errors on A storm and Home, repaired by now.\n',
    )
    const nowhere = pageOf({
      errors: course(1),
      erred: [erredAt(37, course(1), { isMended: true })],
    })
    expect(PageText.ofHappened(nowhere)).toContain('answer. 7 errors, repaired by now.\n')
  })

  it('open the page where they hit many, and stand first in what went wrong otherwise', () => {
    // One in ten runs, where sends are lost in one of thirteen.
    expect(leadWith(course(4), 30).lead).toBe(37)
    expect(leadWith(course(4), 900)).toEqual({ lead: 'send fail lost', wrong: ['37'] })
    // One or two of them are no news, however few ran it.
    expect(leadWith(course(0, 1), 2)).toEqual({ lead: 'send fail lost', wrong: ['37'] })
  })

  it('say first what somebody noticed who repaired it, and then what it is called', () => {
    const task = { ...repairedIn('1.0.5'), noticed: 'saw an empty room' }
    const erred = [erredAt(37, course(4), { task, errors: 1 })]
    const { lead } = pageOf({ daily: [sent], erred }, 1)

    expect(Wording.text(lead?.says ?? [])).toMatch(/somebody saw an empty room, says mender-1\.$/)
    expect(lead?.means).toMatch(/^The other machine/)
    // Of an error that came once the first sentence says it all.
    expect(lead?.began).toEqual([])
  })

  it('say first what somebody could not do', () => {
    const harm = { harm: 'could not send a file', sentence: null }
    const pageWith = (errors: number, span: DaysOfPage) =>
      pageOf({ daily: [sent], erred: [erredAt(37, course(4), { ...harm, errors })] }, span)
    const { lead, times } = pageWith(9, 7)

    expect(Wording.text(lead?.says ?? [])).toBe('Somebody could not send a file.')
    expect(Wording.text(lead?.began ?? [])).toBe('28 errors in 7 days, about 1 in 100 runs.')
    // The number beside each time is of that problem, and of nothing else.
    expect(times.find(({ span }) => span === 7)?.now).toBe(28)
  })

  it('say how many meet it, and what came after a repair that did not hold', () => {
    const erred = [erredAt(37, course(4), { standing: { state: 'back', expected: 4, came: 2 } })]
    const of = (span: DaysOfPage) =>
      Wording.text(pageOf({ daily: [sent], erred }, span).lead?.began ?? [])

    expect(of(7)).toBe(
      '28 errors in 7 days, about 1 in 300 runs. 2 errors came after its repair, so that did not hold.',
    )
    const alone = pageOf({ daily: [sent], erred: [erredAt(37, course(4), { runs: 0 })] })
    expect(Wording.text(alone.lead?.began ?? [])).toBe('28 errors in 7 days.')
    expect(of(1)).toMatch(/errors.*\. 2 errors came after its repair, so that did not hold\.$/)
  })

  it('are not there without any, nor in a year', () => {
    expect(errorsOf(course(0))).toBeNull()
    expect(errorsOf(course(4), 365)).toBeNull()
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
      'Files sent, 36,300 times in a year.',
      'What changed is told of fewer days.',
    ])
    expect(page).toMatchObject({ changed: [], fresh: null, releases: [] })
    expect(page.times.at(-1)).toMatchObject({ span: 365, name: 'A year', now: 36_300, was: null })
    expect(page.groups[0]?.each).toHaveLength(52)
    expect(page.groups[0]?.each.slice(-3)).toEqual([700, 900, 400])
  })

  it('is as long as the project is old', () => {
    const page = pageOf({ daily: year, since: today - 15 }, 365)

    expect(Wording.text(page.says)).toMatch(/^Files sent, 36,300 times since 11 November\.$/)
    expect(page.groups[0]?.each).toEqual([700, 900, 400])
  })
})
