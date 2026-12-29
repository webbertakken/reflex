import { describe, expect, it } from 'vitest'
import { MeasuredPage } from './measured-page.ts'
import { clock, now } from './night.ts'
import { PageText } from './page-text.ts'
import { commitOf, dragging, measuring, nights, roundOf, type Nightly } from './rounds-story.ts'
import { Wording } from './wording.ts'

const pageOf = (all: readonly Nightly[], more?: Parameters<typeof measuring>[1]) =>
  MeasuredPage.of('tram', measuring(all, more).measured.all(now), clock)

const saysOf = (all: readonly Nightly[]): string => Wording.text(pageOf(all).says)

const newsOf = (...all: readonly Nightly[]) =>
  pageOf(all).news.map(({ mark, says, below }) => [mark, Wording.text(says), Wording.text(below)])

const UNDER = { under: 50 }
const within: Nightly = { name: 'Line map', values: nights(9, UNDER) }
const over: Nightly = { values: [...nights(9, UNDER), 73, 75, 71] }
const worse = (name: string, more: Partial<Nightly> = {}): Nightly => ({
  group: 'Choosing a stop',
  name,
  budget: { atMost: 100 },
  values: [...nights(12, UNDER), ...nights(5, 84)],
  ...more,
})

const lastOf = (...values: Nightly['values'][]) =>
  pageOf(values.map((its, nth) => ({ name: `Map ${nth}`, values: its }))).problems.map(
    ({ known }) => known.map(Wording.text),
  )[0]

const lineIn = (...all: readonly Nightly[]) => pageOf(all).groups[0]?.line.dots.at(-1)?.value

// docs/specs/015-measurements/measurements.md, "What is measured"
describe('the page of what is measured', () => {
  it('tells an agent what is over, what needs a word, and all of it in its groups', () => {
    const text = PageText.ofMeasured(pageOf([over, within, worse('City map')]))

    expect(text).toBe(`# One of three is over budget, and one got worse within it.

One thing needs you. Measured 5 hours ago, at 03e8aab, by a workflow, on a machine at 40% of the reference. 17 rounds since 10 December.

## Over their budget

- tram/1: Moving a stop takes 1.5 times its budget.
  - stands: It waits for you.
  - counted: City map, whole was over its budget in 3 of 3 rounds since 24 December. That began within the 10 commits from 03ebaab to 03eaaab.
  - its last rounds: over its budget in 3 of 12 rounds
  - without you: It waits, and stays over its budget.
  - choices: repair | only count | later
  - furthest over: City map, whole: 73 ms, of 50 ms. It was under 50 ms before 24 December.
  - known: 5 rounds in a row within its budget prove it mended.

## Look

- worse: Choosing a stop, City map takes longer. 84 ms, was under 50 ms, of 100 ms, since 22 December.
  - at: choosing-a-stop-city-map
  - choices: why

## Choosing a stop: 1 within

- choosing-a-stop-city-map: City map. 84 of 100 ms, worse, within its budget

## Moving a stop: 1 of 2 over

- moving-a-stop-city-map-whole: City map, whole. 71 of 50 ms, over its budget
- moving-a-stop-line-map: Line map. under 50 of 50 ms, within its budget

All of one: reflex show tram/measured/<what stands before its name>
`)
  })

  it('has the command that sends the first round, and nothing else, before that', () => {
    expect(PageText.ofMeasured(pageOf([]))).toBe(
      '# Nothing is measured here.\n\nThe first round comes with reflex measured tram round.json.\n',
    )
  })

  it.each<[string, readonly Nightly[]]>([
    ['None of two is over budget.', [within, { ...within, name: 'Bus map' }]],
    ['None of one is over budget, and one got worse within it.', [worse('City map')]],
    ['One of two is over budget.', [over, within]],
    ['Two of two are over budget.', [over, { ...over, name: 'Line map' }]],
    [
      'Two measurements without a budget.',
      [
        { ...within, budget: null },
        { ...within, name: 'Bus map', budget: null },
      ],
    ],
    [
      'One measurement without a budget, and one got worse.',
      [worse('City map', { budget: null, isMoreGood: false })],
    ],
  ])('begins: %s', (says, all) => {
    expect(saysOf(all)).toBe(says)
  })

  it('says how much of it the last round had, and when the rest was measured', () => {
    const { below, groups } = pageOf(
      [
        { ...within, values: nights(3, 40) },
        { ...within, name: 'Bus map', values: [40, 40, null] },
      ],
      () => ({ by: 'hand', speed: null }),
    )

    expect(Wording.text(below)).toBe(
      'Measured 5 hours ago, at 03e8aab, by hand. It had 1 of them. 3 rounds since 24 December.',
    )
    expect(groups[0]?.rows.map(({ name, at }) => [name, at])).toEqual([
      ['Line map', null],
      ['Bus map', 'yesterday, 03:40'],
    ])
  })

  it('says of each how it stands', () => {
    const { groups } = pageOf([
      within,
      { ...over, name: 'Bus map', values: [...nights(5, 40), ...nights(4, 70), 44] },
      worse('City map', { group: 'Moving a stop', budget: null, isMoreGood: false }),
      { ...within, name: 'Tunnels', budget: null, values: [40, null] },
    ])

    expect(groups[0]?.rows.map(({ name, is, stands }) => [name, is, stands])).toEqual([
      ['City map', '84 ms', 'worse'],
      ['Bus map', '44 of 50 ms', 'over its budget until lately'],
      ['Line map', 'under 50 of 50 ms', 'within its budget'],
      ['Tunnels', '40 ms', 'without a budget'],
    ])
    const text = PageText.ofMeasured(
      pageOf([within, { ...within, name: 'Tunnels', values: [40, null] }]),
    )
    expect(text).toContain('40 of 50 ms, within its budget, measured yesterday, 03:40\n')
  })

  it('does not say who measured it where nobody told', () => {
    expect(Wording.text(pageOf([within], () => ({ by: null, speed: null })).below)).toBe(
      'Measured 5 hours ago, at 03e8aab. 9 rounds since 18 December.',
    )
  })

  it('has what an agent works on after what needs a person', () => {
    const kept = measuring([over, { ...over, group: 'Opening' }])
    kept.decide(1, 'repair', now)
    const { problems, below } = MeasuredPage.of('tram', kept.measured.all(now), clock)

    expect(problems.map(({ thing }) => [thing.number, thing.mark])).toEqual([
      [2, 'needs a person'],
      [1, 'waiting'],
    ])
    expect(Wording.text(below)).toMatch(/^One thing needs you\. /)
  })

  it('says of a problem how many of it were over in the last round', () => {
    const ended = [...nights(5, 40), ...nights(4, 70), 44]
    const still = [...nights(5, 40), ...nights(5, 70)]
    expect(lastOf(ended, ended)?.[0]).toBe('None of them was over in its last round.')
    expect(lastOf(ended, still)?.[0]).toBe('One of them was over in the last round.')
    expect(lastOf(still, still)).toEqual([
      'Two of them were over in the last round.',
      '3 rounds in a row with all of them within their budget prove it mended.',
    ])
    expect(lastOf(ended)).toEqual([
      '3 rounds in a row within its budget prove it mended. One came so far.',
    ])
  })

  it('draws of each group the one that is nearest to its budget', () => {
    const near = { values: nights(9, 45) }

    expect(lineIn(within, { ...near, budget: { atMost: 90 } }, { ...near, name: 'Bus map' })).toBe(
      50,
    )
    expect(lineIn({ ...within, budget: null }, { ...near, budget: null })).toBe(50)
    expect(lineIn(near, { ...within, values: [...nights(9, 20), 51] })).toBe(51)
  })

  it('leaves out what no round counted for, and what nobody measured for 90 days', () => {
    const kept = measuring([within])
    const told = { ...dragging, name: 'Mine', measured: { is: 40 } }
    kept.takeRounds([roundOf(0, [told], { isPushed: false, commit: commitOf(99) })], now)
    const namesAt = (at: number) => kept.measured.all(at).measurements.map(({ name }) => name)

    expect(namesAt(now)).toEqual(['Line map'])
    expect(namesAt(now + 91 * 86_400_000)).toEqual([])
  })
})

describe('what is worth a word of what is measured', () => {
  it('is a budget that was broken once, or too often to be chance and too seldom to be a problem', () => {
    const calm = [...nights(19, 40), 57]
    const often = Array.from({ length: 20 }, (_, nth) => (nth % 5 === 1 ? 3300 : 2500))

    expect(
      newsOf(
        { values: calm },
        { group: 'Opening', name: 'City map', budget: { atMost: 3000 }, values: often },
      ),
    ).toEqual([
      [
        'too close',
        'Opening, City map is too close to its budget to tell.',
        'It was over its budget of 3,000 ms in 4 of the last 20 rounds. 3,300 ms would hold 19 of 20 rounds.',
      ],
      [
        'over once',
        'Moving a stop, City map, whole was over its budget in the last round.',
        '57 of 50 ms. One round may be chance: the next one tells.',
      ],
    ])
  })

  it('is what is back within its budget, with what it was', () => {
    expect(newsOf({ values: [...nights(5, 40), ...nights(6, 80), ...nights(4, 41)] })).toEqual([
      [
        'back',
        'Moving a stop, City map, whole is within its budget again.',
        '41 ms, was 80 ms, of 50 ms. Proven 24 December.',
      ],
    ])
  })

  it('is what moved the same way in a group, as one thing', () => {
    expect(
      newsOf(
        worse('City map'),
        worse('Line map', { values: [...nights(12, 40), ...nights(5, 95)] }),
      ),
    ).toEqual([
      [
        'worse',
        'Choosing a stop takes longer.',
        'Line map: 95 ms, was 40 ms, of 100 ms. Two measurements did so since 22 December.',
      ],
    ])
  })

  it('names the one of a group that is nearest to its budget, and any where none has one', () => {
    const grown = { group: 'Size', unit: 'MB', values: [...nights(8, 40), ...nights(5, 60)] }
    const fallen = {
      group: 'Speed',
      unit: 'a second',
      values: [...nights(8, 90), ...nights(5, 60)],
    }
    const below = newsOf(
      { ...grown, name: 'Memory', budget: null },
      { ...grown, name: 'The download', budget: null },
      { ...fallen, name: 'Files read', budget: { atLeast: 20 } },
      { ...fallen, name: 'Files written', budget: { atLeast: 50 } },
    )

    expect(below).toEqual([
      [
        'worse',
        'Speed went down.',
        'Files written: 60 a second, was 90 a second, of at least 50 a second. Two measurements did so since 22 December.',
      ],
      [
        'moved',
        'Size went up.',
        'Memory: 60 MB, was 40 MB. Two measurements did so since 22 December.',
      ],
    ])
  })

  it('is two things when they moved more than 8 days apart', () => {
    const early = worse('City map', { values: [...nights(9, UNDER), ...nights(14, 84)] })

    expect(newsOf(early, worse('Line map'))).toHaveLength(2)
  })

  it('names what went up or down where it is no time, and which way is good', () => {
    const size = { group: 'Size', unit: 'MB' }
    const shrunk = [...nights(8, 60), ...nights(5, 38.44)]
    expect(
      newsOf(
        { ...size, name: 'The download', budget: null, values: shrunk },
        { ...size, name: 'Memory', budget: null, isMoreGood: false, values: shrunk },
        {
          ...size,
          name: 'Files read',
          unit: 'a second',
          budget: { atLeast: 4000 },
          values: [...nights(8, 6000), ...nights(5, 4500)],
        },
        { name: 'Bus map', budget: null, isMoreGood: false, values: shrunk },
      ),
    ).toEqual([
      [
        'worse',
        'Size, Files read went down.',
        '4,500 a second, was 6,000 a second, of at least 4,000 a second, since 22 December.',
      ],
      ['moved', 'Size, The download went down.', '38.4 MB, was 60 MB, since 22 December.'],
      ['better', 'Size, Memory went down.', '38.4 MB, was 60 MB, since 22 December.'],
      [
        'better',
        'Moving a stop, Bus map takes less long.',
        '38.4 ms, was 60 ms, since 22 December.',
      ],
    ])
  })

  it('is what was over its budget in old history, of which there is no problem', () => {
    const kept = measuring([{ values: [] }])
    const old = Array.from({ length: 4 }, (_, nth) =>
      roundOf(20 + nth, [{ ...dragging, measured: { is: 70 } }]),
    )
    kept.takeRounds(old, now)
    const { problems, news } = MeasuredPage.of('tram', kept.measured.all(now), clock)

    expect(problems).toEqual([])
    expect(news.map(({ says, below }) => [Wording.text(says), Wording.text(below)])).toEqual([
      ['Moving a stop, City map, whole is over its budget.', '70 of 50 ms, since 3 December.'],
    ])
  })
})
