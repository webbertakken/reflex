import { describe, expect, it } from 'vitest'
import { lineSeen } from './fault-story.ts'
import { LinesPage, type LineRow } from './lines-page.ts'
import { linesPageOf, now, type LinesOf } from './lines-story.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const rowsOf = (...of: Parameters<typeof linesPageOf>) =>
  linesPageOf(...of).rows.flatMap((row): readonly LineRow[] => (row.is === 'line' ? [row] : []))

const line = (number: number, more: Partial<typeof lineSeen> = {}) => ({
  ...lineSeen,
  number,
  ...more,
})

const says = (number: number, words: string, from = 'api') =>
  line(number, { line: words, from, fieldsAt: null, fault: null, level: 'info' })

const at = (asked: NonNullable<LinesOf['asked']>, olderThan: number | null = null) => {
  const query = 'within=7d&olderThan=9'
  const page = linesPageOf([line(3), line(4)], { asked, olderThan, query })
  return [page.older, page.newer]
}

const notesIn = (query: string) => linesPageOf([], { query }).notes

const notesFrom = (oldestDay: number, asked: NonNullable<LinesOf['asked']> = {}) =>
  linesPageOf([], { counted: { oldestDay }, asked }).notes

const longerIn = (
  asked: NonNullable<LinesOf['asked']>,
  lines: Parameters<typeof linesPageOf>[0] = [],
) => linesPageOf(lines, { asked }).longer

const reach = (span: number, asked: NonNullable<LinesOf['asked']> = { most: 2 }) =>
  linesPageOf([line(1), line(2, { at: lineSeen.at + span })], { asked }).reach

describe('the page of lines', () => {
  it('has a row for each line, in pieces', () => {
    expect(rowsOf([line(500)], { query: 'within=7d' })).toEqual([
      {
        is: 'line',
        number: 500,
        at: '09:00:00.123',
        level: 'error',
        project: null,
        from: 'api',
        part: '[berths] ',
        said: 'no room for 3 ',
        fields: [
          { name: 'ships', value: '3' },
          { name: 'quay', value: 'north' },
        ],
        more: 1,
        times: 1,
        to: '/harbour/logs/500?within=7d',
      },
    ])
  })

  it('folds lines of one source in a row that say the same, and hides no other word', () => {
    const lines = [
      says(1, 'moored ship 1'),
      says(2, 'moored ship 1'),
      says(3, 'moored ship 1', 'web'),
      says(4, 'moored ship 1'),
      says(5, 'moored ship 2'),
    ]

    expect(rowsOf(lines).map(({ number, times }) => [number, times])).toEqual([
      [2, 2],
      [3, 1],
      [4, 1],
      [5, 1],
    ])
  })

  it('folds lines of one fault in a row, whatever changes in them', () => {
    const lines = [
      line(1, { line: 'no room for 3', fieldsAt: null, fault: 12 }),
      line(2, { line: 'no room for 4', fieldsAt: null, fault: 12 }),
      line(3, { line: 'no room for 4', fieldsAt: null, fault: 13 }),
    ]

    expect(rowsOf(lines).map(({ number, times }) => [number, times])).toEqual([
      [2, 2],
      [3, 1],
    ])
  })

  it('names each day once there is more than one', () => {
    const lines = [line(1, { at: now - DAY }), line(2)]
    const said = (some: typeof lines) =>
      linesPageOf(some).rows.map((row) => (row.is === 'line' ? row.number : row.says))

    expect(said(lines)).toEqual(['25 December', 1, '26 December', 2])
    expect(said(lines.slice(1))).toEqual([2])
  })

  it('says at the end of a day what was not kept of it', () => {
    const day = Date.parse('2026-12-26')
    const notKept = [
      { day, from: 'api', lines: 1200 },
      { day, from: 'web', lines: 1 },
    ]
    const said = (more: LinesOf = {}) =>
      linesPageOf([line(1)], { counted: { notKept }, ...more }).rows.flatMap((row) =>
        row.is === 'line' ? [] : [row.says],
      )

    expect(said()).toEqual([
      '1,200 lines of api on 26 December were not kept.',
      '1 line of web on 26 December was not kept.',
    ])
    expect(said({ asked: { from: ['web'] } })).toHaveLength(1)
    expect(said({ asked: { notFrom: ['web'] } })).toHaveLength(1)
    expect(said({ asked: { olderThan: 9 } })).toEqual([])
    expect(said({ project: null })[0]).toBe(
      '1,200 lines of harbour api on 26 December were not kept.',
    )
  })

  it('leads to older lines and to newer ones, where there are any', () => {
    expect(at({})).toEqual([null, null])
    expect(at({}, 3)).toEqual(['?within=7d&olderThan=3', null])
    expect(at({ olderThan: 9 })).toEqual([null, '?within=7d&newerThan=4'])
    expect(at({ newerThan: 2, most: 2 })).toEqual([
      '?within=7d&olderThan=3',
      '?within=7d&newerThan=4',
    ])
    expect(at({ newerThan: 2, most: 3 })).toEqual(['?within=7d&olderThan=3', null])
    expect(linesPageOf([], { asked: { newerThan: 2 } })).toMatchObject({ older: null, newer: null })
  })

  it('leads to a longer time when nothing is there', () => {
    expect(longerIn({})).toEqual({ says: 'Look in the last 7 days', to: '?within=7d' })
    expect(longerIn({ within: '30d' })).toBeNull()
    expect(longerIn({ until: now })).toBeNull()
    expect(longerIn({ since: now - DAY })).toBeNull()
    expect(longerIn({}, [line(1)])).toBeNull()
  })

  it('says how far the newest lines reach back, where there are more', () => {
    expect(reach(0)).toBe('The newest 2 lines go back 1 second.')
    expect(reach(2100)).toBe('The newest 2 lines go back 3 seconds.')
    expect(reach(5 * MINUTE)).toBe('The newest 2 lines go back 5 minutes.')
    expect(reach(0, { most: 3 })).toBeNull()
    expect(reach(0, { most: 2, words: 'tide' })).toBeNull()
  })

  it('puts a source first that went silent, even one that wrote nothing in this time', () => {
    const quiet = { last: now - 5 * HOUR, longest: HOUR }
    const lasting = [
      { name: 'harbour-api', last: now, longest: HOUR },
      { name: 'harbour-jobs', ...quiet },
      { name: 'web', ...quiet },
    ]
    const sources = [
      { name: 'harbour-api', isLasting: true, came: 9 },
      { name: 'web', isLasting: true, came: 3 },
    ]
    const page = linesPageOf([], { still: { lasting }, counted: { sources } })

    expect(
      page.sources[0]?.ticks.map(({ says: name, came, silent }) => [name, came, silent]),
    ).toEqual([
      ['jobs', 0, 'silent for 5 hours'],
      ['web', 3, 'silent for 5 hours'],
      ['api', 9, undefined],
    ])
    expect(LinesPage.text(page)).toContain('harbour-jobs 0 (silent for 5 hours), web 3')
  })

  it('shows the first six fields of a line, and the end of what is long where that is a path', () => {
    const fields = {
      a: 'x'.repeat(40),
      b: `/srv/${'y'.repeat(40)}`,
      c: { d: 1 },
      e: 'z'.repeat(32),
      f: 1,
      g: 2,
      h: 3,
    }
    const [row] = rowsOf([line(1, { fields })])

    expect(row?.fields).toEqual([
      { name: 'a', value: `${'x'.repeat(31)}…` },
      { name: 'b', value: `…${'y'.repeat(31)}` },
      { name: 'c', value: '{"d":1}' },
      { name: 'e', value: 'z'.repeat(32) },
      { name: 'f', value: '1' },
      { name: 'g', value: '2' },
    ])
  })

  it('says that its columns and counts leave words and fields aside, once these are looked for', () => {
    const told = 'The columns and the counts are of all lines, whatever stands in them.'
    expect(['words=tide', 'field=ship:Ada', 'not-field=part:quay'].flatMap(notesIn)).toEqual([
      told,
      told,
      told,
    ])
    expect(notesIn('within=7d&level=info&from=api')).toEqual([])
    expect(LinesPage.text(linesPageOf([], { query: 'words=tide' }))).toContain(`- ${told}`)
  })

  it('says since when there are lines, where the time goes back further', () => {
    const today = Date.parse('2026-12-26')

    expect(notesFrom(today)).toEqual(['There are lines since 26 December.'])
    expect(notesFrom(today, { within: '1h' })).toEqual([])
    expect(notesFrom(today - DAY)).toEqual([])
  })

  it('leads to the errors, without what these cannot be asked', () => {
    const query = 'within=7d&words=tide&field=ship:Ada&level=info&most=5'

    expect(linesPageOf([], { query }).otherList).toBe('/harbour/errors?within=7d&words=tide')
  })
})

const some = [
  { project: 'harbour', page: { lines: [line(1), line(4)], olderThan: 1 } },
  { project: 'tram', page: { lines: [line(2), line(3), line(4)], olderThan: null } },
]

const numbers = (asked: NonNullable<LinesOf['asked']>) => {
  const page = linesPageOf([], { project: null, pages: some, asked })
  return [page.written.length, page.older, page.newer]
}

describe('the lines of all projects', () => {
  it('stand together, each with its project', () => {
    const page = linesPageOf([], { project: null, pages: some, asked: { most: 9 } })

    expect(page.whose).toBe('all projects')
    expect(page.rows.map((row) => row.is === 'line' && `${row.project} ${row.number}`)).toEqual([
      'harbour 1',
      'tram 3',
      'harbour 4',
      'tram 4',
    ])
    expect(page.rows[0]).toMatchObject({ to: '/harbour/logs/1?' })
    expect(page.older).toBe('?olderThan=1')
    expect(page.written[1]).toMatch(/^2026-12-26T09:00:00\.123Z error tram harbour-api: \[berths/)
  })

  it('end at a page with every line that has the number of its end', () => {
    expect(numbers({ most: 1 })).toEqual([2, '?olderThan=4', null])
    expect(numbers({ most: 1, newerThan: 0 })).toEqual([1, '?olderThan=1', '?newerThan=1'])
  })
})

describe('the text of it', () => {
  it('has each line whole, with its moment in UTC', () => {
    const text = LinesPage.text(linesPageOf([line(3), line(4)], { olderThan: 3 }))

    expect(text).toContain('# Lines are coming in.\n\nThe last one came just now.')
    expect(text).toContain('Lines of harbour, the last 24 hours.\n\n- levels: error 4 (asked for)')
    expect(text).toContain('- older lines: ?olderThan=3\n')
    expect(text).toContain(
      '\n2026-12-26T09:00:00.123Z error harbour-api: [berths] no room for 3 {"ships":3,"quay":"north"}\n  at moor (src/berths.ts:41:7)\n',
    )
  })

  it('says what is not there', () => {
    const notKept = [{ day: Date.parse('2026-12-26'), from: 'api', lines: 9 }]
    const text = LinesPage.text(linesPageOf([line(3)], { counted: { lastLine: null, notKept } }))

    expect(text).toContain('# No line came yet.\n')
    expect(text).toContain('\n## To begin with it\n\nSee to it that the log lines')
    expect(text).toContain('- 9 lines of api on 26 December were not kept.')
    const older = linesPageOf([line(3)], { asked: { olderThan: 9 } })
    expect(LinesPage.text(older)).toContain('- newer lines: ?newerThan=3')
    expect(LinesPage.text(linesPageOf([]))).toContain('\nLook in the last 7 days: ?within=7d\n')
  })

  it('has how far it reaches back, and who wrote nearly all of it', () => {
    const sources = ['api', 'web', 'jobs', 'gate'].map((name, nth) => ({
      name,
      isLasting: true,
      came: nth === 0 ? 97 : 1,
    }))
    const text = LinesPage.text(
      linesPageOf([line(3)], { counted: { sources }, asked: { most: 1 } }),
    )

    expect(text).toContain(
      '- The newest 1 line goes back 1 second.\n- api wrote 97 of every 100 lines. Without them: ?not-from=api\n',
    )
  })
})
