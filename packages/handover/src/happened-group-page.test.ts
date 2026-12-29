import type { HappenedThere } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { asleep, course, event, now, sent, thereWith, today } from './ferry.ts'
import { HappenedGroupPage } from './happened-group-page.ts'
import type { DaysOfPage } from './happenings.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const pageOf = (name: string, there: Partial<HappenedThere> = {}, span: DaysOfPage = 7) =>
  HappenedGroupPage.of('ferry', thereWith(there), name, span, now)

const unnamed = { names: [], groups: [] }

const steady = (many: number, type = (nth: number) => `${nth}`) =>
  Array.from({ length: many }, (_, nth) => event(['page', 'open', type(nth)], course(100 - nth)))

const more = (type: string) => event(['page', 'open', type], course(10, 60, 62, 58, 60, 61, 30))

const saysOf = (daily: HappenedThere['daily'], there: Partial<HappenedThere> = {}) => {
  const page = pageOf('page', { daily, names: unnamed, ...there })
  return page && Wording.text(page.says)
}

// docs/specs/004-interface-design/pages.md, "The page of a group"
describe('the page of a group', () => {
  it('tells an agent what is in it, what changed first and then what came most', () => {
    const page = pageOf('Sending')

    expect(page && PageText.ofHappenedGroup(page)).toBe(
      `# Sending: one of three changed.

Does it arrive? It counts Files sent only.
This group alone. Days are in UTC. Today is counted until 14:00, and so is the day that it stands beside.

## In each time

- Today: 61, was 61, as often as before
- 7 days: 793, was 793, as often as before
- 30 days: 3,599, was 3,599, as often as before
- A year: 7,259

## What is in it

- the receiver was asleep: 159, was 26, 6.1 times as often, worse
  - event: send/fail/asleep
- Files sent: 793, was 793, as often as before
  - event: send/start
- Sends that failed: 224, was 91, 2.5 times as often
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
      [70, 0.5, '200 of 100 went on'],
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
  })
})
