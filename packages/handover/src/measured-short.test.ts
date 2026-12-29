import type { MeasuredCounts } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FindPage } from './find-page.ts'
import { FirstPage } from './first-page.ts'
import { HappenedPage } from './happened-page.ts'
import { MeasuredShort } from './measured-short.ts'
import { answer, clock, now, since } from './night.ts'
import { PageText } from './page-text.ts'
import { ProjectPage } from './project-page.ts'
import { commitOf, dragging, measuring, nights, roundOf } from './rounds-story.ts'
import { Wording } from './wording.ts'

const tram = measuring([
  { values: [...nights(9, 40), 73, 75, 71] },
  { name: 'Line map', values: nights(9, 40) },
])

const counts: MeasuredCounts = { all: 38, budgets: 38, over: 5, worse: 0, isWorseWithin: true }

const cameOf = (...all: readonly (readonly [string, number, Partial<MeasuredCounts>?])[]) => {
  const said = MeasuredShort.came(
    all.map(([project, came, more = {}]) => ({ project, measured: { ...counts, ...more, came } })),
  )
  return said && Wording.text(said)
}

// docs/specs/015-measurements/measurements.md, "What leads there"
describe('what is measured, in a sentence', () => {
  it.each<[string, Partial<MeasuredCounts>]>([
    ['5 of 38 over', {}],
    ['38 within', { over: 0 }],
    ['38 without a budget', { over: 0, budgets: 0 }],
  ])('is as short as %j for a table', (says, more) => {
    expect(MeasuredShort.count({ ...counts, ...more })).toBe(says)
  })

  it.each<[string | null, readonly (readonly [string, number, Partial<MeasuredCounts>?])[]]>([
    [null, [['tram', 0]]],
    [
      '38 measurements came from tram, and five are over budget.',
      [
        ['tram', 38],
        ['ferry', 0],
      ],
    ],
    ['1 measurement came from tram, and one is over budget.', [['tram', 1, { over: 1 }]]],
    [
      '40 measurements came from tram and ferry, and none is over budget.',
      [
        ['tram', 38, { over: 0 }],
        ['ferry', 2, { over: 0 }],
      ],
    ],
    [
      '3 measurements came from 3 projects, and 15 are over budget.',
      [
        ['tram', 1],
        ['ferry', 1],
        ['harbour', 1],
      ],
    ],
    ['6 measurements came from tram.', [['tram', 6, { budgets: 0, over: 0 }]]],
  ])('tells who was away: %j', (says, all) => {
    expect(cameOf(...all)).toBe(says)
  })
})

describe('what leads to what is measured', () => {
  it('is the first page, under its first sentence and beside who uses it', () => {
    const { measured } = tram.news(since, now, 4)
    const page = FirstPage.of([answer('tram', {}, { measured }), answer('ferry', {})], since, clock)
    const text = PageText.of(page)

    expect(text).toContain(
      'came 2 seconds ago. 2 measurements came from tram, and one is over budget.\n',
    )
    expect(text).toContain('| Project | Used by | Came back | Three months in a row | Measured |\n')
    expect(text).toContain(
      '| tram | 612 visits | not asked there | not asked there | 1 of 2 over |',
    )
    expect(text).toContain('| ferry | 612 visits | not asked there | not asked there | nothing |')

    const early = FirstPage.of([answer('tram', {}, { measured, used: null })], since, clock)
    expect(PageText.of(early)).toContain('| tram | 2 seconds ago | 1 of 2 over |')
  })

  it('counts there only what was measured since somebody looked', () => {
    expect(tram.news(now, now, 4).measured).toMatchObject({ came: 0, over: 1 })
  })

  it('is the page of a project, and that of what happens there', () => {
    const [whole, there] = [tram.project(now, 4), tram.happenedThere(now)]
    const sentence = `## What is measured

- One of two measurements is over budget.
  - more: reflex show tram/measured
`

    expect(PageText.ofProject(ProjectPage.of('tram', whole, there, clock))).toContain(sentence)
    expect(PageText.ofHappened(HappenedPage.of('tram', there, 7, now))).toContain(sentence)
  })

  it('is nothing where nothing is measured', () => {
    const none = measuring([])

    expect(none.news(since, now, 4).measured).toBeNull()
    const page = ProjectPage.of('tram', none.project(now, 4), none.happenedThere(now), clock)
    expect(page.measured).toBeNull()
    expect(PageText.ofProject(page)).not.toContain('measured')
  })

  it('is find, by its group and its name', () => {
    tram.takeRounds(
      [
        roundOf(0, [{ ...dragging, name: 'Bus map', measured: { is: 40 } }], {
          isPushed: false,
          commit: commitOf(500),
        }),
      ],
      now,
    )
    const pageOf = (asked: string) =>
      FindPage.of(
        asked,
        [{ project: 'tram', found: tram.find(FindPage.within('tram', asked), now, 8) }],
        clock,
      )

    expect(PageText.ofFound(pageOf('tram stop city'))).toContain(
      '- tram/measured/moving-a-stop-city-map-whole: Moving a stop, City map, whole. Measured: 71 of 50 ms, over its budget.\n',
    )
    expect(pageOf('moving bus').measurements.map(({ says }) => Wording.text(says))).toEqual([
      'Measured, and none of its rounds counts yet.',
    ])
    expect(Wording.text(pageOf('map').says)).toBe('3 found for "map".')
    expect(pageOf('tram').measurements).toEqual([])
  })
})
