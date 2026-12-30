import { describe, expect, it } from 'vitest'
import { lineSeen } from './fault-story.ts'
import { LinePage } from './line-page.ts'
import { linePageOf } from './lines-story.ts'
import { problem } from './night.ts'

const fault = {
  number: 12,
  words: 'no room for <num>',
  state: 'ongoing',
  problem: null,
  looked: null,
  all: 49,
} as const
const query = 'within=7d&level=error&field=ships:3'
const DAY = 86_400_000

const saidIn = (line: string, fieldsAt: number | null = null) =>
  linePageOf({ line: { ...lineSeen, line, fieldsAt } }).said

describe('the page of one line', () => {
  it('says what it says, who wrote it and when', () => {
    expect(linePageOf()).toMatchObject({
      said: 'no room for 3',
      source: 'api',
      level: 'error',
      written: 'api wrote it 59 minutes ago, on 26 December at 09:00:00.123.',
    })
  })

  it('says what is left of a line that has no words, and what broke in a report of a crash', () => {
    expect(saidIn('[berths] ')).toBe('[berths]')
    expect(saidIn('{"ships":3}', 0)).toBe('It has no words')
    expect(saidIn('the tide\nis late')).toBe('the tide')
    const crash = 'Bun v1.3.13 (bf2e2cec) Linux x64\nCPU: avx\npanic(main thread): no memory'
    expect(saidIn(crash)).toBe('panic(main thread): no memory')
  })

  it('leads back to its list, and from its values to the lines that have them', () => {
    const page = linePageOf({}, query)

    expect(page.back).toBe('/harbour/logs?within=7d&level=error&field=ships%3A3')
    expect(page.here).toBe('/harbour/logs/500?within=7d&level=error&field=ships%3A3')
    expect(page.read.from.only).toBe(`${page.back}&from=harbour-api`)
    expect(page.fault).toBeNull()
  })

  it('leads to its fault with how often that came, or to the problem that it is', () => {
    expect(linePageOf({ fault }, query).fault).toEqual({
      state: 'Ongoing.',
      says: 'It came 49 times in all.',
      whole: 'See this error, and what to do with it',
      to: '/harbour/errors/12?within=7d',
    })
    const warning = { ...lineSeen, level: 'warn' } as const
    expect(linePageOf({ line: warning, fault: { ...fault, all: 1 } }).fault).toMatchObject({
      says: 'It came this once.',
      whole: 'See this warning, and what to do with it',
    })
    expect(linePageOf({ fault: { ...fault, problem: problem(51) } }, query).fault).toMatchObject({
      state: 'Repair it?',
      says: 'It is problem 51.',
      to: '/harbour/51',
    })
  })

  it('has the lines around it, and their days once there is more than one', () => {
    const before = { ...lineSeen, number: 499, at: lineSeen.at - DAY }
    const around = { number: 500, lines: [before, lineSeen, { ...lineSeen, number: 501 }] }
    const looked = { earlier: 1, later: 1, query: [['around', 'same']] } as const
    const page = linePageOf({ around }, 'order=most', looked)

    expect(page.around.lines.map(({ day, isThis }) => [day, isThis])).toEqual([
      ['25 December', false],
      ['26 December', true],
      [null, false],
    ])
    expect(page.around.lines[0]).toMatchObject({ to: '/harbour/logs/499?', at: '09:00:00.123' })
    expect(page.around.other).toBe('?order=most&around=every#around')
    expect(page.around.earlier).toBe('?order=most&around=same&earlier=26&later=1#around')
    expect(page.here).toBe('/harbour/logs/500?order=most&around=same')
    expect(linePageOf().around.lines[0]?.day).toBeNull()
  })

  it('is a text as well', () => {
    const before = {
      ...lineSeen,
      number: 499,
      at: lineSeen.at - DAY,
      line: 'up',
      fieldsAt: null,
      fields: {},
    }
    const text = LinePage.text(
      linePageOf({ fault, around: { number: 500, lines: [before, lineSeen] } }),
    )

    expect(text).toContain('# A line of harbour: `no room for 3`\n\napi wrote it 59 minutes ago')
    expect(text).toContain(
      'Ongoing. It came 49 times in all. Read all of it at `/harbour/errors/12?`.',
    )
    expect(text).toContain('It is told here and asks nothing of you.')
    expect(text).toContain('- ships: 3\n- quay: north\n')
    expect(text).toContain(
      '      25 December\n      09:00:00.123 error api: up\n      26 December\n    > 09:00:00.123 error api: [berths] no room for 3 ships=3 quay=north (1 more row)',
    )
    expect(LinePage.text(linePageOf())).not.toContain('in all')
  })

  it('has the code of its places in its text, for whoever repairs it', () => {
    const around = [{ file: 'src/berths.ts', line: 41, first: 40, rows: ['const moor =', '  x()'] }]
    const text = LinePage.text(linePageOf({ code: { folders: [], editor: 'zed', around } }))

    expect(text).toContain(
      'The code at src/berths.ts:41, as it was then:\n\n      40 | const moor =\n    > 41 |   x()',
    )
  })
})
