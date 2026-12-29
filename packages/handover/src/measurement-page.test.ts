import type { Round } from '@reflex/measuring'
import { describe, expect, it } from 'vitest'
import { MeasurementPage } from './measurement-page.ts'
import { clock, now } from './night.ts'
import { PageText } from './page-text.ts'
import { commitOf, dragging, measuring, nights, roundOf, type Nightly } from './rounds-story.ts'
import { Wording } from './wording.ts'

const PATH = 'moving-a-stop-city-map-whole'

const pageOf = (
  its: Nightly,
  {
    more,
    apart = [],
    beside = [],
  }: {
    readonly more?: Parameters<typeof measuring>[1]
    readonly apart?: readonly Round[]
    readonly beside?: readonly Nightly[]
  } = {},
) => {
  const kept = measuring([its, ...beside], more)
  if (apart.length > 0) kept.takeRounds(apart, now)
  const one = kept.measured.one(PATH, now)
  if (one === null) throw new Error('it is not there')
  return MeasurementPage.of('tram', one, clock)
}

const saysOf = (its: Nightly): string => Wording.text(pageOf(its).says)
const knownOf = (...asked: Parameters<typeof pageOf>): readonly string[] =>
  pageOf(...asked).known.map(Wording.text)

const UNDER = { under: 50 }

const isSlow = (nightsAgo: number) => nightsAgo % 2 === 0

const stretchesOf = (...asked: Parameters<typeof pageOf>) =>
  pageOf(...asked).stretches.map(Wording.text)

/** What is known of one that was 30 ms, and had another budget five nights ago. */
const withFormer = (was: Round['measurements'][number]['budget']) => {
  const ledger = measuring([{ values: [30, 30] }])
  ledger.takeRounds([roundOf(5, [{ ...dragging, measured: { is: 30 }, budget: was }])], now)
  const one = ledger.measured.one(PATH, now)
  return one && MeasurementPage.of('tram', one, clock).known.map(Wording.text)
}

// docs/specs/015-measurements/measurements.md, "One measurement"
describe('the page of one measurement', () => {
  it('tells an agent all that is known of it', () => {
    const page = pageOf(
      { values: [...nights(3, UNDER), 73, 75, 71] },
      {
        beside: [{ name: 'Line map', values: [40] }],
        apart: [
          roundOf(1, [{ ...dragging, measured: { is: 44 } }], {
            isPushed: false,
            by: 'hand',
            at: now - 28 * 3_600_000,
            speed: null,
            link: null,
          }),
        ],
      },
    )

    expect(PageText.ofMeasurement(page))
      .toBe(`# Moving a stop, City map, whole: 71 ms, over its budget of 50 ms.

The longest the page stands still while a stop is dragged. Less is better.

## What is known

- It was over in 3 of 3 rounds since 24 December.
- That began within the 10 commits from 03ebaab to 03eaaab.
- 5 rounds in a row within its budget prove it mended.
- The machine does not explain it.
- From one round to the next it swings 1.1 times, while nothing changes.
- commits: git log --oneline 03ebaab..03eaaab
- measure again: yarn measure:map
- send a round: reflex measured tram round.json

## Its problem

- tram/1: Moving a stop takes 1.5 times its budget.
  - stands: It waits for you.
  - counted: City map, whole was over its budget in 3 of 3 rounds since 24 December. That began within the 10 commits from 03ebaab to 03eaaab.
  - its last rounds: over its budget in 3 of 6 rounds
  - without you: It waits, and stays over its budget.
  - choices: repair | only count | later

## What it was

- Since 24 December: 73 ms, the middle of 3 rounds. It moved within 03ebaab..03eaaab.
- Since 21 December: under 50 ms, the middle of 3 rounds.

## The last rounds

- Over its budget in 3 of 6 rounds.
- 03:40, 03e8aab: 71 ms, over, machine at 40%
  - more: https://github.com/mona/tram/actions/runs/1000
- yesterday, 04:40, 03e9aab: 44 ms, not pushed, so it counts for nothing
- yesterday, 03:40, 03e9aab: 75 ms, over, machine at 40%
  - more: https://github.com/mona/tram/actions/runs/1001
- 24 December, 03eaaab: 73 ms, over, machine at 40%
  - more: https://github.com/mona/tram/actions/runs/1002
- 23 December, 03ebaab: under 50 ms, machine at 40%
  - more: https://github.com/mona/tram/actions/runs/1003
- 22 December, 03ecaab: under 50 ms, machine at 40%
  - more: https://github.com/mona/tram/actions/runs/1004
- 21 December, 03edaab: under 50 ms, machine at 40%
  - more: https://github.com/mona/tram/actions/runs/1005

## Beside it, Moving a stop

- moving-a-stop-line-map: Line map. 40 of 50 ms, within its budget
`)
  })

  it.each<[string, Nightly]>([
    ['44 ms, within its budget of 50 ms.', { values: [44] }],
    ['57 ms, over its budget of 50 ms for once.', { values: [...nights(9, 40), 57] }],
    [
      '44 ms in the last round, and over its budget of 50 ms before that.',
      { values: [...nights(5, 40), ...nights(4, 70), 44] },
    ],
    [
      '40 ms, too close to its budget of 50 ms to tell.',
      { values: Array.from({ length: 20 }, (_, nth) => (nth % 5 === 1 ? 60 : 40)) },
    ],
    ['49 ms, worse, within its budget of 50 ms.', { values: [...nights(8, 20), ...nights(5, 49)] }],
    [
      '41 ms, back within its budget of 50 ms.',
      { values: [...nights(5, 40), ...nights(6, 80), ...nights(4, 41)] },
    ],
    ['38.4 ms.', { values: [38.4], budget: null }],
    [
      '49 ms, worse than before.',
      { values: [...nights(8, 20), ...nights(5, 49)], budget: null, isMoreGood: false },
    ],
  ])('begins: %s', (says, its) => {
    expect(saysOf(its)).toBe(`Moving a stop, City map, whole: ${says}`)
  })

  it('begins with it that no round counts, where nothing was pushed', () => {
    const page = pageOf({ values: [44] }, { more: () => ({ isPushed: false }) })

    expect(Wording.text(page.says)).toBe(
      'Moving a stop, City map, whole: none of its rounds counts yet.',
    )
    expect(page.known).toEqual([])
    expect(page.rounds).toHaveLength(1)
  })

  it('says which way is better, as far as somebody said so', () => {
    const below = (its: Partial<Nightly>) =>
      Wording.text(pageOf({ values: [44], means: null, ...its }).below)

    expect(below({ budget: { atLeast: 20 } })).toBe('More is better.')
    expect(below({ budget: null, isMoreGood: false })).toBe('Less is better.')
    expect(below({ budget: null, means: 'Files.' })).toBe('Files.')
    const { how: _, ...rest } = dragging
    const silent = pageOf({ ...rest, values: [44], means: null, budget: null, how: null })
    expect(PageText.ofMeasurement(silent)).toMatch(/ms\.\n\n## What is known\n\n- send a round/)
  })

  it('says whether it goes with the machine', () => {
    const values = Array.from({ length: 12 }, (_, nth) => (isSlow(11 - nth) ? 70 : 40))

    expect(knownOf({ values }, { more: (ago) => ({ speed: isSlow(ago) ? 0.3 : 0.9 }) })).toContain(
      'It goes with the machine: over in 6 of 6 rounds on the slower machines and in 0 of 6 on the faster ones.',
    )
    expect(knownOf({ values }, { more: () => ({ speed: null }) }).join(' ')).not.toContain(
      'machine',
    )
  })

  it('says how much it swings, and which budget would hold', () => {
    const values = Array.from({ length: 20 }, (_, nth) =>
      nth % 5 === 1 ? 60 : 30 + 10 * (nth % 2),
    )

    expect(knownOf({ values })).toEqual([
      'It was over in 4 of the last 20 rounds.',
      '60 ms would hold 19 of 20 rounds.',
      'The machine does not explain it.',
      'From one round to the next it swings 1.3 times, while nothing changes.',
    ])
  })

  it('counts the rounds that prove it mended, and says what did', () => {
    const over = [...nights(5, 40), ...nights(3, 80)]
    expect(knownOf({ values: [...over, 40] })).toContain(
      '5 rounds in a row within its budget prove it mended. One came so far.',
    )
    expect(knownOf({ values: [...over, ...nights(5, 40)] })[0]).toBe(
      'It was over in 3 of 8 rounds since 19 December. That ended with 03e8aab, 03:40.',
    )
    expect(knownOf({ values: [70, 70] }).join(' ')).toContain('19 rounds in a row')
  })

  it('tells what it was between its moves, and within which commits it moved', () => {
    const values = [...nights(8, 20), ...nights(5, 45)]

    expect(stretchesOf({ values })).toEqual([
      'Since 22 December: 45 ms, the middle of 5 rounds. It moved within 03edaab..03ecaab.',
      'Since 14 December: 20 ms, the middle of 8 rounds.',
    ])
    expect(stretchesOf({ values }, { more: () => ({ commit: commitOf(0) }) })[0]).toBe(
      'Since 22 December: 45 ms, the middle of 5 rounds. No commit moved it: the round before was of the same.',
    )
  })

  it('tells since when its budget is what it is', () => {
    expect(withFormer({ atMost: 80 })).toContain('Its budget was 80 ms before yesterday, 03:40.')
    expect(withFormer(null)).toContain('It had no budget before yesterday, 03:40.')
  })

  it('has 32 rounds, of which 8 with their link, and counts the others', () => {
    const page = pageOf({ values: nights(40, 40) })

    expect(page.rounds).toHaveLength(32)
    expect(page.more && Wording.text(page.more)).toBe('8 rounds came before those.')
    const text = PageText.ofMeasurement(page)
    expect(text.split('  - more: ')).toHaveLength(9)
    expect(text).toContain('- 8 rounds came before those.')
    expect(text).toContain('- Since the first round: over its budget in 0 of 40 rounds.')
    expect([page.line.dots.length, page.whole?.dots.length]).toEqual([32, 40])
  })

  it('has no problem that is of others in its group', () => {
    const over = { name: 'Line map', values: [...nights(5, 40), ...nights(4, 70)] }

    expect(pageOf({ values: [40] }, { beside: [over] }).problem).toBeNull()
  })

  it('is not there for an address that nothing has', () => {
    expect(measuring([]).measured.one(PATH, now)).toBeNull()
  })
})
