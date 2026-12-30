import type { HappenedThere } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { asleep, course, event, clock, sent, thereWith, today, type ThereGiven } from './ferry.ts'
import { HappenedGroupPage } from './happened-group-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const pageOf = (name: string, there: ThereGiven = {}, span: DaysOfPage = 7) =>
  HappenedGroupPage.of('ferry', thereWith(there), name, span, clock)

const unnamed = { names: [], groups: [] }

const steady = (many: number, type = (nth: number) => `${nth}`) =>
  Array.from({ length: many }, (_, nth) => event(['page', 'open', type(nth)], course(100 - nth)))

const more = (type: string) => event(['page', 'open', type], course(10, 60, 62, 58, 60, 61, 30))

const saidOf = (daily: HappenedThere['daily'], there: ThereGiven = {}) => {
  const page = pageOf('page', { daily, names: unnamed, ...there })
  return page && [page.says, page.below].map(Wording.text)
}

// docs/specs/004-interface-design/pages.md, "The page of a group"
describe('the page of a group', () => {
  it('says what its number counts, where its makers have a word for that', () => {
    const names = {
      names: [{ events: [sent.event], name: 'Files sent', means: 'One was sent.' }],
      groups: [
        {
          name: 'Sending',
          means: 'Any?',
          holds: ['Files sent'],
          called: ['file', 'files'] as const,
        },
      ],
    }
    const sentTimes = (many: number) => {
      const page = pageOf('Sending', { names, daily: [event(sent.event, course(0, many))] })
      return page && Wording.text(page.says)
    }

    expect(sentTimes(1)).toMatch(/^Sending: 1 file in 7 days/)
    expect(sentTimes(30)).toMatch(/^Sending: 30 files in 7 days/)
  })

  it('tells an agent what is in it, as its makers wrote it', () => {
    const page = pageOf('Sending')

    expect(page && PageText.ofHappenedGroup(page)).toBe(
      `# Sending: 793 in 7 days, as many as the 7 days before.

Does it arrive? One of its three things changed. It counts Files sent only.
This group alone. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

## In each time

- 24 hours: 122, was 122, as often as before
- 7 days: 793, was 793, as often as before
- 30 days: 3,599, was 3,599, as often as before
- Since 28 August: 7,259

## What is in it

- Files sent: 793, was 793, as often as before
  - event: send/start
- Sends that failed: 224, was 91, 2.5 times as often
- the receiver was asleep: 159, was 26, 6.1 times as often, worse
  - event: send/fail/asleep
`,
    )
  })

  it('says that those came beside it which its number does not count', () => {
    const names = {
      names: [
        { events: [['send', 'start']] as const, name: 'Files sent', means: 'Sent.' },
        { events: [['link', 'open']] as const, name: 'Links opened', means: 'Opened.' },
      ],
      groups: [
        {
          name: 'Sending',
          means: 'Does it arrive?',
          holds: ['Files sent', 'Links opened'],
          total: ['Files sent'],
        },
      ],
    }
    const daily = [
      ...['fresh', 'again'].map((kind) => event(['send', 'start', kind], course(9))),
      event(['link', 'open'], course(4)),
    ]

    expect(pageOf('Sending', { names, daily })?.title).toBe('What came beside it')
    expect(pageOf('Sending')?.title).toBe('What is in it')
  })

  it('says how much there was, and under it how many things changed', () => {
    expect(saidOf(steady(3))).toEqual([
      'Page: 2,079 in 7 days, 8 % more than the 7 days before.',
      '',
    ])
    expect(saidOf([more('a')])?.[1]).toBe('It changed more than usual.')
    expect(saidOf([more('a'), more('b')])?.[1]).toBe('Both things in it changed.')
    expect(saidOf(['a', 'b', 'c'].map(more))?.[1]).toBe('All three things in it changed.')
    expect(saidOf([...steady(2), more('9')])?.[1]).toBe('One of its three things changed.')
    expect(saidOf(steady(3), { since: today })?.[0]).toBe('Page: 2,079 today.')
  })

  it('says how much of all each thing is, where that is a fact', () => {
    const sharesOf = (daily: HappenedThere['daily'], span: 1 | 7 = 7) =>
      pageOf('page', { daily, names: unnamed }, span)?.holds.map(({ share }) => share)
    const two = [event(['page', 'open', 'a'], course(90)), event(['page', 'open', 'b'], course(10))]

    expect(sharesOf(two)).toEqual(['90 %', '10 %'])
    expect(sharesOf(two.slice(1))).toEqual([null])
    expect(
      sharesOf([event(['page', 'open', 'a'], course(1)), event(['page', 'open', 'b'], course(1))]),
    ).toEqual([null, null])
    const page = pageOf('page', { daily: two, names: unnamed })
    expect(page && PageText.ofHappenedGroup(page)).toContain('  - of all: 90 %\n')
  })

  it('has what changed first and then what came most where there are too many to see at once', () => {
    const types = Array.from({ length: 13 }, (_, nth) => `${nth}`)
    const many = {
      names: [
        {
          events: [['page', 'open'] as const],
          name: 'To [type]',
          means: 'A page.',
          more: 'bad' as const,
        },
      ],
      groups: [{ name: 'Pages', means: 'Which?', holds: ['To [type]'] }],
    }
    const rising = [...steady(12, (nth) => String(types[11 - nth])), more('12')]
    const first = (daily: HappenedThere['daily']) =>
      pageOf('Pages', { daily, names: many })
        ?.holds.slice(0, 3)
        .map(({ name }) => name)

    expect(first(rising)).toEqual(['To 12', 'To 11', 'To 10'])
    expect(first(steady(3, (nth) => String(types[2 - nth])).toReversed())).toEqual([
      'To 0',
      'To 1',
      'To 2',
    ])
  })

  it('names all that its number counts', () => {
    const types = ['a', 'b', 'c', 'd']
    const names = types.map((type) => ({
      events: [['page', 'open', type] as const],
      name: `To ${type}`,
      means: 'A page.',
    }))
    const total = names.map(({ name }) => name)
    const page = pageOf('Pages', {
      daily: types.map((type) => event(['page', 'open', type], course(3))),
      names: { names, groups: [{ name: 'Pages', means: 'Which?', holds: total, total }] },
    })

    expect(page && Wording.text(page.below)).toBe('Which? It counts To a, To b, To c, To d only.')
  })

  it('has a row for forty, and counts what the others came to', () => {
    const page = pageOf('page', { daily: steady(42), names: unnamed })

    expect(page?.holds).toHaveLength(40)
    expect(page?.more && Wording.text(page.more)).toBe('2 others had 833 together.')
    expect(page && Wording.text(page.below)).toBe('')
  })

  it('names twelve of those that did not come in these days', () => {
    const gone = Array.from({ length: 14 }, (_, nth) =>
      event(['page', 'open', `old ${nth}`], course(0, 5, ...Array.from({ length: 20 }, () => 0))),
    )
    const silentOf = (many: number) => {
      const page = pageOf('page', { daily: [...steady(1), ...gone.slice(0, many)], names: unnamed })
      return page?.silent && Wording.text(page.silent)
    }

    expect(silentOf(1)).toBe('Not in these days: Open old 0.')
    expect(silentOf(14)).toMatch(/^Not in these days: Open old 0, .* old 11, and 2 others\.$/)
  })

  it('is not there for a name that no group has', () => {
    expect(pageOf('sending')).toBeNull()
    expect(pageOf('Sending', { daily: [sent, asleep] })).not.toBeNull()
  })
})

// docs/specs/006-counting/names.md, "A group"
describe('the page of a group in order', () => {
  const steps = ['opened', 'paired', 'sent']
  const there = (...often: readonly number[]) => ({
    daily: often.map((many, nth) => event(['tour', String(steps[nth])], course(many))),
    names: {
      names: steps.map((step) => ({
        events: [['tour', step] as const],
        name: `It was ${step}`,
        means: 'A step.',
      })),
      groups: [
        {
          name: 'The tour',
          means: 'How far people get.',
          holds: steps.map((step) => `It was ${step}`),
          total: ['It was opened'],
          inOrder: true,
        },
      ],
    },
  })

  it('says how many went on from each step to the next, and not which comes most', () => {
    const page = pageOf('The tour', there(20, 5, 10))

    expect(page?.steps?.map(({ now: many, ofFirst, wentOn }) => [many, ofFirst, wentOn])).toEqual([
      [140, 1, null],
      // More came to the one after it, so it was counted later.
      [35, 0.25, 'counted later'],
      [70, 0.5, '50 of 100 went on'],
    ])
    expect(page && Wording.text(page.says)).toBe('The tour: 70 of 140 in 7 days.')
    expect(page && PageText.ofHappenedGroup(page)).toContain(`## Step by step

- It was opened: 140, was 130, 8 % more often
  - event: tour/opened
- It was paired: 35, was 33, 6 % more often
  - event: tour/paired
  - from the step before: counted later
`)
  })

  it('says so where more came to the second step than to the first', () => {
    const page = pageOf('The tour', there(5, 20, 10))

    expect(page?.steps?.map(({ wentOn }) => wentOn)).toEqual([
      null,
      'more came here',
      '50 of 100 went on',
    ])
  })

  it('has a step to which nobody came, and nobody can go on from there', () => {
    const page = pageOf('The tour', there(0, 5))

    expect(page?.steps?.map(({ ofFirst, wentOn }) => [ofFirst, wentOn])).toEqual([
      [0, null],
      [0, null],
      [0, '0 of 100 went on'],
    ])
    expect(page?.silent).toBeNull()
  })

  it('says of few only how many came', () => {
    const page = pageOf('The tour', there(2, 1))

    expect(page?.steps?.map(({ now: many, wentOn }) => [many, wentOn])).toEqual([
      [14, null],
      [7, null],
      [0, null],
    ])
  })

  it('is there before anybody came', () => {
    const page = pageOf('The tour', { ...there(), daily: [sent] })

    expect(page && Wording.text(page.says)).toBe('The tour: nothing came in the last year.')
    expect(page?.steps).toHaveLength(3)
  })
})
