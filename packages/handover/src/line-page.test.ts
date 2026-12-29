import { describe, expect, it } from 'vitest'
import { lineSeen } from './fault-story.ts'
import { LinePage } from './line-page.ts'
import { linePageOf } from './lines-story.ts'
import { problem } from './night.ts'

const fault = { number: 12, words: 'no room for <num>', state: 'ongoing', problem: null } as const
const query = 'within=7d&level=error&field=ships:3'

describe('the page of one line', () => {
  it('leads back to its list, and from its values to the lines that have them', () => {
    const page = linePageOf({}, query)

    expect(page.back).toBe('/harbour/logs?within=7d&level=error&field=ships%3A3')
    expect(page.here).toBe('/harbour/logs/500?within=7d&level=error&field=ships%3A3')
    expect(page.read.from.only).toBe(`${page.back}&from=harbour-api`)
    expect(page.toAround).toBe('?within=7d&level=error&field=ships%3A3&around=same#around')
    expect(page.fault).toBeNull()
  })

  it('leads to its fault, or to the problem that it is', () => {
    expect(linePageOf({ fault }, query).fault).toEqual({
      says: [
        { text: 'no room for ', isBlank: false },
        { text: '<num>', isBlank: true },
      ],
      state: 'Ongoing',
      to: '/harbour/errors/12?within=7d',
    })
    expect(linePageOf({ fault: { ...fault, problem: problem(51) } }, query).fault).toMatchObject({
      state: 'Repair it?',
      to: '/harbour/51',
    })
  })

  it('has the lines around it once somebody asks', () => {
    const around = { number: 500, lines: [{ ...lineSeen, number: 499 }, lineSeen] }
    const looked = { around: 'same', earlier: 1, later: 1, query: [['around', 'same']] } as const
    const page = linePageOf({ around }, 'order=most', looked)

    expect(page.around?.lines[0]?.to).toBe('/harbour/logs/499?')
    expect(page.around?.close).toBe('?order=most#line')
    expect(page.here).toBe('/harbour/logs/500?order=most&around=same')
    expect(LinePage.text(page)).toContain('## The lines around it, of the same source')
  })

  it('is a text as well', () => {
    const text = LinePage.text(linePageOf({ fault }))

    expect(text).toContain('# A line of harbour')
    expect(text).toContain('    [berths] no room for 3')
    expect(text).toContain(
      'It is one of `no room for <num>`, ongoing. Read that at `/harbour/errors/12?`.',
    )
    expect(LinePage.text(linePageOf())).not.toContain('It is one of')
  })

  it('has the code of its places in its text, for whoever repairs it', () => {
    const around = [{ file: 'src/berths.ts', line: 41, first: 40, rows: ['const moor =', '  x()'] }]
    const text = LinePage.text(linePageOf({ code: { folder: null, editor: 'zed', around } }))

    expect(text).toContain(
      'The code at src/berths.ts:41, as it was then:\n\n      40 | const moor =\n    > 41 |   x()',
    )
  })
})
