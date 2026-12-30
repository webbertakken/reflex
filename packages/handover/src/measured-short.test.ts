import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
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

const DAY = 86_400_000

const slow = [...nights(9, 40), ...nights(3, 73)]

/** What all of these are in one sentence, so many days after the last round. */
const saysOf = (all: Parameters<typeof measuring>[0], later = 0): string => {
  const at = now + later * DAY
  const { measured } = measuring(all).news(since, at, 4)
  return measured === null ? '' : Wording.text(MeasuredShort.says(measured, Clock.at(at, 'UTC')))
}

// docs/specs/015-measurements/measurements.md, "What leads there"
describe('what is measured, in a sentence', () => {
  it('is what somebody notices who uses it, the worst first', () => {
    expect(saysOf([{ values: slow }, { group: 'Opening', values: nights(9, 40) }])).toBe(
      'Moving a stop is slow.',
    )
    const slower = { group: 'Opening', values: [...nights(9, 40), ...nights(3, 150)] }
    expect(saysOf([{ values: slow }, slower])).toBe('Opening is slow. One more is over its budget.')
    expect(saysOf([{ values: slow }, slower, { ...slower, group: 'Zooming' }])).toBe(
      'Opening is slow. Two more are over their budgets.',
    )
  })

  it('counts a group once, however many of its measurements are over', () => {
    expect(saysOf([{ values: slow }, { name: 'Line map', values: slow }])).toBe(
      'Moving a stop is slow.',
    )
  })

  it('says what got worse within its budget, and that all else is well', () => {
    expect(saysOf([{ values: [...nights(9, 20), ...nights(9, 40)] }])).toBe(
      'Moving a stop is slower than before.',
    )
    expect(saysOf([{ values: nights(9, 40) }])).toBe('Everything is fast enough.')
    expect(saysOf([{ values: nights(9, 40), budget: null }])).toBe('Nothing here has a budget yet.')
  })

  it('says of old rounds that they are old, and nothing of today', () => {
    expect(saysOf([{ values: slow }, { group: 'Opening', values: slow }], 87)).toBe(
      'Nobody has measured for 87 days.',
    )
    const { measured } = tram.news(since, now, 4)
    const isOver = (at: number) => measured && MeasuredShort.isOver(measured, at)
    expect([isOver(now), isOver(now + 87 * DAY)]).toEqual([true, false])
  })
})

describe('what leads to what is measured', () => {
  it('is the lane of its project on the first page', () => {
    const { measured } = tram.news(since, now, 4)
    const page = FirstPage.of([answer('tram', {}, { measured }), answer('ferry', {})], since, clock)

    expect(PageText.of(page)).toContain('- tram, over budget: Moving a stop is slow.\n')
  })

  it('counts there only what was measured since somebody looked', () => {
    expect(tram.news(now, now, 4).measured).toMatchObject({
      came: 0,
      each: [{ state: 'over' }, { state: 'within' }],
    })
  })

  it('is the page of a project, and that of what happens there', () => {
    const [whole, there] = [tram.project(now, 4), tram.happenedThere(now)]
    const sentence = `## What is measured

- Moving a stop is slow.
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
