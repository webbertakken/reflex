import { describe, expect, it } from 'vitest'
import { lineSeen } from './fault-story.ts'
import { linesPageOf, now, type LinesOf } from './lines-story.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const levels = { debug: 0, info: 2300, warn: 12, error: 1 }

const toldOf = (asked: LinesOf['asked'] = {}, more: LinesOf = {}, lines = [lineSeen]) => {
  const { says, below } = linesPageOf(lines, { asked, counted: { levels }, ...more }).now
  return [Wording.text(says), below]
}

const still = (project: string, longest: number | null) => ({
  project,
  still: { longest, lasting: [] },
})

describe('what the page of lines answers', () => {
  it('is whether they still come, while nobody looks for some of them', () => {
    expect(toldOf()[0]).toBe('Lines are coming in.')
    expect(toldOf({ within: '7d', most: 5 })[0]).toBe('Lines are coming in.')
    expect(toldOf({}, { still: { longest: HOUR }, counted: { lastLine: now - 2 * HOUR } })[0]).toBe(
      'Lines stopped coming.',
    )
  })

  it('goes by the shortest silence of several projects', () => {
    const told = (...stills: ReturnType<typeof still>[]) =>
      toldOf({}, { counted: { lastLine: now - 2 * HOUR }, stills })[0]

    expect(told(still('harbour', 9 * HOUR), still('tram', HOUR))).toBe('Lines stopped coming.')
    expect(told(still('harbour', 9 * HOUR), still('tram', null))).toBe(
      'The last line came 2 hours ago.',
    )
  })

  it('is when the last one came of those that somebody looks for, and how many did', () => {
    expect(toldOf({ levels: ['error'] })).toEqual([
      'The last error came 59 minutes ago.',
      '1 line came in harbour in the last 24 hours.',
    ])
    expect(toldOf({ levels: ['warn'] })[0]).toBe('The last warning came 59 minutes ago.')
    expect(toldOf({ levels: ['warn', 'error'] })).toEqual([
      'The last error or warning came 59 minutes ago.',
      '13 lines came in harbour in the last 24 hours.',
    ])
    expect(toldOf({ levels: ['info', 'error'] })[0]).toBe(
      'The last line like that came 59 minutes ago.',
    )
    expect(toldOf({ from: ['harbour-api'] })[0]).toBe('The last line of api came 59 minutes ago.')
    expect(toldOf({ from: ['harbour-api'] }, { project: null })[0]).toBe(
      'The last line of harbour-api came 59 minutes ago.',
    )
    expect(toldOf({ from: ['api', 'jobs'] })[0]).toBe(
      'The last line like that came 59 minutes ago.',
    )
    expect(toldOf({ notFrom: ['api'], levels: ['error'] })[0]).toBe(
      'The last error like that came 59 minutes ago.',
    )
  })

  it('counts nothing by words and by fields', () => {
    const where = 'In harbour, in the last 24 hours.'

    expect(toldOf({ words: 'tide' })).toEqual([
      'The last line like that came 59 minutes ago.',
      where,
    ])
    expect(toldOf({ fields: [{ name: 'ship', value: 'Ada', isLeftOut: false }] })[1]).toBe(where)
  })

  it('says so when there is none', () => {
    expect(toldOf({ words: 'tide' }, {}, [])).toEqual([
      'No line like that came.',
      'In harbour, in the last 24 hours.',
    ])
    expect(toldOf({ levels: ['error'] }, {}, [])[0]).toBe('No error came.')
  })

  it('is how many came in a time that is over', () => {
    const over = { since: now - 2 * HOUR, until: now - HOUR }

    expect(toldOf(over)).toEqual(['2,313 lines came.', 'In harbour, from 08:00 to 09:00.'])
    expect(toldOf(over, {}, [])[0]).toBe('No line came.')
  })

  it('is from when to when, on a page of older lines or of newer ones', () => {
    const older = { ...lineSeen, at: lineSeen.at - 2 * HOUR }

    expect(toldOf({ olderThan: 9 }, {}, [older, lineSeen])).toEqual([
      'Lines from 07:00 to 09:00.',
      '2 lines of harbour, the newest at the bottom.',
    ])
    expect(toldOf({ newerThan: 9 })[0]).toBe('Lines of 09:00.')
  })
})
