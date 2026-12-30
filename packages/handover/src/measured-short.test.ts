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

// docs/specs/015-measurements/measurements.md, "What leads there"
describe('what is measured, in a sentence', () => {
  it.each<[string, Partial<MeasuredCounts>]>([
    ['Five of 38 measurements are over budget.', {}],
    [
      'None of 38 measurements is over budget, and four got worse within it.',
      { over: 0, worse: 4 },
    ],
    ['38 measurements without a budget.', { over: 0, budgets: 0 }],
    [
      'One measurement without a budget, and one got worse.',
      { all: 1, over: 0, budgets: 0, worse: 1, isWorseWithin: false },
    ],
  ])('is: %s', (says, more) => {
    expect(Wording.text(MeasuredShort.says({ ...counts, ...more }))).toBe(says)
  })
})

describe('what leads to what is measured', () => {
  it('is the lane of its project on the first page', () => {
    const { measured } = tram.news(since, now, 4)
    const page = FirstPage.of([answer('tram', {}, { measured }), answer('ferry', {})], since, clock)

    expect(PageText.of(page)).toContain(
      '- tram, over budget: One of two measurements is over budget.\n',
    )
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
    expect(PageText.ofHappened(HappenedPage.of('tram', there, 7, clock))).toContain(sentence)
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
        { words: asked, kind: null, project: null },
        [{ project: 'tram', found: tram.find(FindPage.within('tram', asked), now, 8) }],
        clock,
      )

    expect(PageText.ofFound(pageOf('tram stop city'))).toContain(
      '- tram/measured/moving-a-stop-city-map-whole: Moving a stop, City map, whole, 71 of 50 ms, slow.\n',
    )
    expect(pageOf('moving bus').measurements.map(({ says }) => Wording.text(says))).toEqual([
      'no round counts yet',
    ])
    expect(Wording.text(pageOf('map').says)).toBe('3 measurements have "map".')
    expect(pageOf('tram').measurements).toEqual([])
  })
})
