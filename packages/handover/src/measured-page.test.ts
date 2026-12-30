import type { ProblemInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { MeasuredPage } from './measured-page.ts'
import { MeasuredRow } from './measured-row.ts'
import { clock, now, problem } from './night.ts'
import { PageText } from './page-text.ts'
import { commitOf, dragging, measuring, nights, roundOf, type Nightly } from './rounds-story.ts'
import { Thing } from './thing.ts'
import { Wording } from './wording.ts'

const DAY = 86_400_000

const pageOf = (all: readonly Nightly[], more?: Parameters<typeof measuring>[1]) =>
  MeasuredPage.of('tram', measuring(all, more).measured.all(now), clock)

const UNDER = { under: 50 }
const within: Nightly = { name: 'Line map', values: nights(9, UNDER) }
const over: Nightly = { values: [...nights(9, UNDER), 73, 75, 71] }
const often: Nightly = {
  group: 'Opening',
  budget: { atMost: 3000 },
  values: Array.from({ length: 20 }, (_, nth) => (nth % 5 === 1 ? 3300 : 2500)),
}
const once: Nightly = { group: 'Panning', values: [...nights(20, 40), 57] }
const worse = (name: string, more: Partial<Nightly> = {}): Nightly => ({
  group: 'Choosing a stop',
  name,
  budget: { atMost: 100 },
  values: [...nights(12, UNDER), ...nights(5, 84)],
  ...more,
})

const beginOf = (all: readonly Nightly[]): readonly string[] => {
  const { says, below } = pageOf(all)
  return [Wording.text(says), Wording.text(below)]
}

const rowsOf = (...all: readonly Nightly[]) =>
  pageOf(all).rows.map(({ what, name, verdict, is, says }) => [
    what,
    name,
    verdict,
    is,
    Wording.text(says),
  ])

const turnedOf = (...all: readonly Nightly[]) =>
  pageOf(all).turned.map(({ mark, name, says }) => [mark, name, Wording.text(says)])

/** What comes of each choice at the first of these, by its name. */
const bringsIn = (kept: ReturnType<typeof measuring>) => {
  const [row] = MeasuredPage.of('tram', kept.measured.all(now), clock).rows
  const choices = row?.problem?.choices ?? row?.ask?.choices ?? []
  return Object.fromEntries(choices.map(({ name, brings }) => [name, brings]))
}

const bringsOf = (...all: readonly Nightly[]) => bringsIn(measuring(all))

/** A problem, and the same with what each of its choices brings. */
const chosen = (about: Partial<ProblemInNews>) => {
  const its = problem(1, about)
  const thing = Thing.whole({ project: 'tram', problem: its }, clock)
  return [thing, MeasuredRow.chosenFrom(thing, its)] as const
}

/** The page so many days after the last round. */
const daysAfter = (days: number, all: readonly Nightly[]) => {
  const at = now + days * DAY
  return MeasuredPage.of('tram', measuring(all).measured.all(at), Clock.at(at, 'UTC'))
}

// docs/specs/015-measurements/measurements.md, "What is measured"
describe('the page of what is measured', () => {
  it('tells an agent what to decide, what can wait, and all of it in its groups', () => {
    const text = PageText.ofMeasured(pageOf([over, within, worse('City map'), often]))

    expect(text).toBe(`# Moving a stop is slow.

It takes 1.5 times its budget. Opening is slow now and then. Measured 5 hours ago.

## Can wait

- tram/1: Moving a stop takes 1.5 times its budget.
  - stands: It waits for you.
  - counted: City map, whole was over its budget in 3 of 3 rounds since 24 December. 10 commits came just before that.
  - its last rounds: over its budget in 3 of 12 rounds
  - without you: It stays over its budget.
  - choices: repair (best, for it is over in most of its rounds) | only count | later
  - is: City map, whole: 73 ms, the middle of 3 rounds, its budget is 50 ms, 1.5 times its budget
  - known: Slow since 24 December, in 1 of the 2 ways it is measured. It was under 50 ms before.
  - at: moving-a-stop-city-map-whole
  - if repair: An agent looks for it in the 10 commits that came just before, and repairs it. 5 rounds in a row within its budget prove it mended.
  - if only count: Nobody repairs it, and Reflex does not ask you again. It is measured all the same.
- Opening, City map, whole: slow now and then
  - is: City map, whole: 2,500 ms, in its last round, within its budget of 3,000 ms
  - known: Slow now and then: over its budget in 4 of the last 20 rounds.
  - at: opening-city-map-whole
  - choices: make it faster | wider budget | later
  - if make it faster: The next agent that is free looks for what takes long. The budget stays as it is.
  - if wider budget: An agent sets the budget to 3,300 ms, which would have held 19 of the last 20 rounds. For whoever uses it nothing changes.
  - if later: Reflex asks again once it was over its budget in more than 4 of the last 20 rounds.

## Nothing to decide

- Choosing a stop, City map: slower than before
  - is: City map: 84 ms, in its last round, its budget is 100 ms
  - known: Slower than before. It was under 50 ms until 22 December.
  - at: choosing-a-stop-city-map
  - choices: why
  - if why: An agent looks for the reason, and its answer stands here.

## Opening: slow now and then

- opening-city-map-whole: City map, whole. 2,500 of 3,000 ms, slow now and then

## Choosing a stop: slower than before

- choosing-a-stop-city-map: City map. 84 of 100 ms, slower than before

## Moving a stop: slow

- moving-a-stop-city-map-whole: City map, whole. 73 of 50 ms, slow
- moving-a-stop-line-map: Line map. under 50 of 50 ms, fast enough

## How it is measured

- 20 rounds since 7 December, the last one by a workflow, 03:40. Its machine was at 40% of the speed of the one that the budgets were set on.
- measure again: yarn measure:map

All of one: reflex show tram/measured/<what stands before its name>
`)
  })

  it('has the words for an agent that sends the first round, and nothing else, before that', () => {
    expect(PageText.ofMeasured(pageOf([]))).toMatch(
      /^# Nothing is measured in tram yet\.\n\nThat is fine, .*\n\n## To begin with it\n\nMeasure this project [^#]*: reflex measured tram round\.json\n[^#]*$/,
    )
  })

  it.each<[string, string, readonly Nightly[]]>([
    ['Everything is fast enough.', 'Measured 5 hours ago.', [within]],
    [
      'Everything is within budget.',
      'Measured 5 hours ago.',
      [within, { ...within, name: 'Busy', unit: '%' }],
    ],
    ['Nothing here has a budget yet.', 'Measured 5 hours ago.', [{ ...within, budget: null }]],
    [
      'Opening is slow now and then.',
      'Zooming is slow now and then as well. Measured 5 hours ago.',
      [often, { ...often, group: 'Zooming' }],
    ],
    [
      'Moving a stop is slow.',
      'It takes 1.5 times its budget. Two more are slow as well. Measured 5 hours ago.',
      [over, { ...over, group: 'Zooming' }, { ...over, group: 'Panning' }],
    ],
    [
      'Drawing is short of budget.',
      'Measured 5 hours ago.',
      [
        {
          group: 'Drawing',
          unit: 'a second',
          budget: { atLeast: 60 },
          values: [...nights(9, 60), 41, 42, 40],
        },
      ],
    ],
    [
      'Panning is slow the last time.',
      'It takes 1.1 times its budget. Measured 5 hours ago.',
      [once],
    ],
  ])('begins: %s %s', (says, below, all) => {
    expect(beginOf(all)).toEqual([says, below])
  })

  it('says of old rounds that nobody measured since, for they tell nothing of today', () => {
    const { says, below, isOld, well } = daysAfter(20, [within])
    expect(Wording.text(says)).toBe('Nobody has measured for 20 days.')
    expect(Wording.text(below)).toBe(
      'How it is today is not known. Everything was fast enough then.',
    )
    expect([isOld, well?.says]).toEqual([true, 'One was fast enough'])
    expect(Wording.text(daysAfter(20, [over]).below)).toBe(
      'How it is today is not known. Moving a stop was slow then.',
    )
    expect(daysAfter(20, [within, { ...within, group: 'Zooming' }]).well?.says).toBe(
      'Two were fast enough',
    )
  })

  it('is old by its own pace, or after two weeks where it has none', () => {
    expect(daysAfter(3, [within]).isOld).toBe(false)
    expect(daysAfter(4, [within]).isOld).toBe(true)
    const young = [{ ...within, values: [40] }]
    expect(daysAfter(13, young).isOld).toBe(false)
    expect(daysAfter(14, young).isOld).toBe(true)
  })

  it('says how it was measured, as far as anybody told', () => {
    const { how, groups } = pageOf(
      [
        { ...within, values: nights(3, 40) },
        { ...within, name: 'Bus map', values: [40, 40, null] },
      ],
      () => ({ by: 'hand', speed: null }),
    )

    expect(how && Wording.text(how)).toBe(
      '3 rounds since 24 December, the last one by hand, 03:40. The last round had 1 of the 2.',
    )
    expect(groups[0]?.rows.map(({ name, at }) => [name, at])).toEqual([
      ['Line map', null],
      ['Bus map', 'yesterday, 03:40'],
    ])
    const silent = pageOf([within], () => ({ by: null, speed: null })).how
    expect(silent && Wording.text(silent)).toBe('9 rounds since 18 December, the last one, 03:40.')
  })

  it('says of each how it stands', () => {
    const { groups } = pageOf([
      within,
      { ...over, name: 'Bus map', values: [...nights(5, 40), ...nights(4, 70), 44] },
      worse('City map', { group: 'Moving a stop', budget: null, isMoreGood: false }),
      { ...within, name: 'Tunnels', budget: null, values: [40, null] },
    ])

    expect(groups[0]?.rows.map(({ name, is, stands }) => [name, is, stands])).toEqual([
      ['City map', '84 ms', 'slower than before'],
      ['Bus map', '70 of 50 ms', 'slow until lately'],
      ['Line map', 'under 50 of 50 ms', 'fast enough'],
      ['Tunnels', '40 ms', 'without a budget'],
    ])
  })

  it('leaves out what no round counted for, and what nobody measured for 90 days', () => {
    const kept = measuring([within])
    const told = { ...dragging, name: 'Mine', measured: { is: 40 } }
    kept.takeRounds([roundOf(0, [told], { isPushed: false, commit: commitOf(99) })], now)
    const namesAt = (at: number) => kept.measured.all(at).measurements.map(({ name }) => name)

    expect(namesAt(now)).toEqual(['Line map'])
    expect(namesAt(now + 91 * DAY)).toEqual([])
  })
})

describe('what has a word to say of what is measured', () => {
  it('is told by what somebody does about it', () => {
    const kept = measuring([over, { ...over, group: 'Zooming' }, once, often])
    kept.decide(1, 'repair', now)
    const { rows, says } = MeasuredPage.of('tram', kept.measured.all(now), clock)

    expect(rows.map(({ what, name }) => [what, name])).toEqual([
      ['can wait', 'Zooming'],
      ['can wait', 'Opening'],
      ['in hand', 'Moving a stop'],
      ['leave', 'Panning'],
    ])
    // What is worst stands in the first sentence, whoever is at it.
    expect(Wording.text(says)).toBe('Moving a stop is slow.')
  })

  it('needs nobody once it is only counted', () => {
    const kept = measuring([over])
    kept.decide(1, 'only count', now)

    expect(MeasuredPage.of('tram', kept.measured.all(now), clock).rows[0]?.what).toBe('leave')
  })

  it('may be chance once, and says of how many of its measurements it is', () => {
    expect(
      rowsOf(once, { ...once, name: 'Bus map' }, { ...once, name: 'Trees', values: [40] }),
    ).toEqual([
      [
        'leave',
        'Panning',
        'slow the last time',
        '57 ms',
        'Slow the last time, in 2 of the 3 ways it is measured. That may be chance: the next round tells.',
      ],
    ])
  })

  it('needs somebody now once its agent asks something', () => {
    const kept = measuring([over])
    kept.decide(1, 'repair', now)
    kept.act(1, { does: 'take', agent: 'hubot' }, now)
    const question = { words: 'Which map?', choices: ['This one', 'All'], pick: 0 }
    kept.act(1, { does: 'ask', agent: 'hubot', question }, now)

    expect(MeasuredPage.of('tram', kept.measured.all(now), clock).rows[0]?.what).toBe('decide')
    expect(bringsIn(kept)).toMatchObject({
      later: 'The agent stands still. It goes on once you answer.',
    })

    const close = measuring([often])
    const at = { measurement: 'opening-city-map-whole', name: 'measured' } as const
    close.decideMeasured(at.measurement, 'budget', now)
    close.actOnWhy(at, { does: 'take', agent: 'hubot' }, now)
    close.actOnWhy(at, { does: 'ask', agent: 'hubot', question }, now)
    expect(MeasuredPage.of('tram', close.measured.all(now), clock).rows[0]?.what).toBe('decide')
  })

  it('says when all of them went over', () => {
    const ended = [...nights(5, 40), ...nights(4, 70), 44]

    expect(rowsOf({ values: ended }, { name: 'Bus map', values: ended })[0]?.[4]).toBe(
      'Slow since 22 December, in both ways it is measured. It was 40 ms before.',
    )
    const all = [ended, ended, ended].map((values, nth) => ({ name: `Map ${nth}`, values }))
    expect(rowsOf(...all)[0]?.[4]).toContain(', in all 3 ways it is measured.')
    expect(rowsOf({ values: [70, 72, 71] })[0]?.[4]).toBe('Slow since 24 December.')
  })

  it('names what was over in old history, of which there is no problem', () => {
    const kept = measuring([{ values: [] }])
    const old = Array.from({ length: 4 }, (_, nth) =>
      roundOf(20 + nth, [{ ...dragging, measured: { is: 70 } }]),
    )
    kept.takeRounds(old, now)
    const { rows } = MeasuredPage.of('tram', kept.measured.all(now), clock)
    expect(rows.map(({ name }) => name)).toEqual(['Moving a stop'])
  })

  it('says no more of a repair than is known where no round tells', () => {
    const measured = { over: [], isOpen: true, furthest: null }

    const [plain, told] = chosen({ measured })
    expect(told.choices?.[0]).toEqual(plain.choices?.[0])
    const [error, same] = chosen({})
    expect(same).toBe(error)
  })

  it('says what comes of a repair, by how many commits there are to look through', () => {
    expect(bringsOf(over)).toMatchObject({
      repair:
        'An agent looks for it in the 10 commits that came just before, and repairs it. 5 rounds in a row within its budget prove it mended.',
    })
    expect(bringsOf({ values: [70, 72, 71] })['repair']).toMatch(
      /^An agent looks for what did it, and repairs that\. /,
    )
    const paced = measuring([over], (nightsAgo) => ({ nth: 4000 - nightsAgo }))
    expect(bringsIn(paced)['repair']).toMatch(
      /^An agent looks at the one commit that came just before, and repairs it\. /,
    )
  })

  it.each([
    ['It stays over its budget. It stands here until you choose.', [73, 75, 71]],
    [
      'The last round was within its budget. After four more in a row it closes by itself.',
      [73, 75, 71, 44],
    ],
    [
      'The last two rounds were within its budget. After three more in a row it closes by itself.',
      [73, 75, 71, 44, 44],
    ],
  ])('says beside Later how it goes on: %s', (later, values) => {
    expect(bringsOf({ values: [...nights(9, 40), ...values] })).toMatchObject({ later })
  })

  it('has no times where more is better, nor where nobody says what is allowed', () => {
    const [fall] = pageOf([
      { unit: 'a second', budget: { atLeast: 60 }, values: [...nights(9, 60), 41, 42, 40] },
    ]).rows
    expect([fall?.times, fall?.ruler?.is.toFixed(2)]).toEqual([null, '1.46'])
    const [free] = pageOf([worse('City map', { budget: null, isMoreGood: false })]).rows
    expect([free?.times, free?.ruler, free?.budget]).toEqual([null, null, null])
  })

  it('has no times where nothing at all is allowed', () => {
    const [none] = pageOf([{ budget: { atMost: 0 }, values: [...nights(9, 0), 3, 4, 3] }]).rows
    expect(none?.times).toBeNull()
  })
})

describe('what is well', () => {
  it('is told by the nearest to its budget of each group, eight at most', () => {
    const near = { ...within, group: 'Zooming', name: 'Near', values: nights(9, 45) }
    const [zooming] =
      pageOf([{ ...near, name: 'Far', values: nights(9, 5) }, near]).well?.rows ?? []
    expect(zooming?.is).toBe('45 of 50 ms')

    const ten = Array.from({ length: 10 }, (_, nth) => ({ ...within, group: `Map ${nth}` }))
    const { well } = pageOf(ten)
    expect([well?.says, well?.rows.length, well?.more]).toEqual([
      'Ten are fast enough',
      8,
      'and 2 more',
    ])
  })

  it('is told together, the nearest to its budget first', () => {
    const { well } = pageOf([
      { ...within, values: nights(9, 20) },
      { ...within, group: 'Zooming', values: nights(9, 45) },
      { ...within, group: 'Panning' },
      over,
      { ...over, group: 'Opening' },
    ])

    expect(well).toMatchObject({
      says: 'Two are fast enough',
      rows: [
        { name: 'Zooming', is: '45 of 50 ms' },
        { name: 'Panning', is: 'under 50 of 50 ms' },
      ],
      more: null,
    })
  })

  it('has no word of a budget where nobody said what is allowed', () => {
    expect(pageOf([within]).well?.says).toBe('One is fast enough')
    expect(pageOf([{ ...within, budget: null }]).well?.says).toBe('One is without a budget')
    expect(pageOf([over]).well).toBeNull()
  })
})

describe('what changed besides', () => {
  it('is what is back within its budget, with what it was', () => {
    expect(turnedOf({ values: [...nights(5, 40), ...nights(6, 80), ...nights(4, 41)] })).toEqual([
      ['back', 'Moving a stop, City map, whole', '41 ms, was 80 ms, of 50 ms. Proven 24 December.'],
    ])
  })

  it('is what got better, or moved where nobody said which way is good, once for each group', () => {
    const shrunk = [...nights(8, 60), ...nights(5, 38.44)]
    const size = { group: 'Size', unit: 'MB', budget: null, values: shrunk }
    expect(
      turnedOf(
        { ...size, name: 'The download' },
        { ...size, name: 'Memory', isMoreGood: false },
        { ...size, name: 'Files', isMoreGood: false },
        worse('City map'),
      ),
    ).toEqual([
      ['moved', 'Size, The download', '38.4 MB, was 60 MB, since 22 December.'],
      [
        'better',
        'Size, Memory',
        '38.4 MB, was 60 MB, since 22 December. So did one more of its measurements.',
      ],
    ])
  })
})
