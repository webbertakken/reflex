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

const saysOf = (daily: HappenedThere['daily'], there: ThereGiven = {}) => {
  const page = pageOf('page', { daily, names: unnamed, ...there })
  return page && Wording.text(page.says)
}

// docs/specs/004-interface-design/pages.md, "The page of a group"
describe('the page of a group', () => {
  it('tells an agent what is in it, as its makers wrote it', () => {
    const page = pageOf('Sending')

    expect(page && PageText.ofHappenedGroup(page)).toBe(
      `# Sending: one of three changed.

Does it arrive? It counts Files sent only.
This group alone. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

## In each time

- 24 hours: 122, was 122, as often as before
- 7 days: 793, was 793, as often as before
- 30 days: 3,599, was 3,599, as often as before
- A year: 7,259

## What is in it

- Files sent: 793, was 793, as often as before
  - event: send/start
- Sends that failed: 224, was 91, 2.5 times as often
- the receiver was asleep: 159, was 26, 6.1 times as often, worse
  - event: send/fail/asleep
`,
    )
  })

  it('counts those that changed in its first sentence', () => {
    expect(saysOf(steady(3))).toBe('page: nothing changed more than usual.')
    expect(saysOf([more('a')])).toBe('page: it changed.')
    expect(saysOf([more('a'), more('b')])).toBe('page: both changed.')
    expect(saysOf(['a', 'b', 'c'].map(more))).toBe('page: all three changed.')
    expect(saysOf(steady(3), { since: today })).toBe('page: 2,079 times today.')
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
    expect(page && Wording.text(page.below)).toBe('All of its events together.')
  })

  it('names twelve of those that did not come in these days', () => {
    const gone = Array.from({ length: 14 }, (_, nth) =>
      event(['page', 'open', `old ${nth}`], course(0, 5, ...Array.from({ length: 20 }, () => 0))),
    )
    const silentOf = (many: number) => {
      const page = pageOf('page', { daily: [...steady(1), ...gone.slice(0, many)], names: unnamed })
      return page?.silent && Wording.text(page.silent)
    }

    expect(silentOf(1)).toBe('Not in these days: page open old 0.')
    expect(silentOf(14)).toMatch(/^Not in these days: page open old 0, .* old 11, and 2 others\.$/)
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
      [35, 0.25, '25 of 100 went on'],
      [70, 0.5, 'more came here'],
    ])
    expect(page && PageText.ofHappenedGroup(page)).toContain(`## Step by step

- It was opened: 140, was 130, 8 % more often
  - event: tour/opened
- It was paired: 35, was 32.5, 8 % more often
  - event: tour/paired
  - from the step before: 25 of 100 went on
`)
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
