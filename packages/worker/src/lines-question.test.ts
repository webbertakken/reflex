import { describe, expect, it } from 'vitest'
import { LinesQuestion } from './lines-question.ts'

const asked = (query: string) => LinesQuestion.ofLines(new URLSearchParams(query))

const nothing = {
  within: null,
  since: null,
  until: null,
  levels: [],
  from: [],
  notFrom: [],
  words: null,
  fields: [],
  olderThan: null,
  newerThan: null,
  most: 200,
}

describe('a question about lines', () => {
  it('needs nothing', () => {
    expect(asked('')).toEqual({ read: nothing })
  })

  it('can ask for all of it together, and for some of it more than once', () => {
    const query =
      `within=7d&since=2026-12-26T10:00Z&until=2026-12-26&level=warn,error&from=api&from=web
      &not-from=jobs&words=refused&field=ship:Ada: 2&not-field=part:berths
      &olderThan=7&newerThan=8&most=5`.replaceAll(/\n\s*/g, '')

    expect(asked(query)).toEqual({
      read: {
        within: '7d',
        since: Date.parse('2026-12-26T10:00Z'),
        until: Date.parse('2026-12-26'),
        levels: ['warn', 'error'],
        from: ['api', 'web'],
        notFrom: ['jobs'],
        words: 'refused',
        fields: [
          { name: 'ship', value: 'Ada: 2', isLeftOut: false },
          { name: 'part', value: 'berths', isLeftOut: true },
        ],
        olderThan: 7,
        newerThan: 8,
        most: 5,
      },
    })
  })

  it.each([
    ['within=2h', 'within has to be 15m, 1h, 24h, 7d or 30d'],
    ['since=yesterday', 'since has to be a moment, such as 2026-12-26T10:00Z'],
    ['until=', 'until has to be a moment, such as 2026-12-26T10:00Z'],
    ['level=loud', 'level.0 has to be debug, info, warn or error, with a comma between them'],
    ['from=', 'from.0 has to be 1 to 200 characters'],
    ['words=ab', 'words has to be 3 characters or more'],
    ['field=ship', 'field.0 has to be a name and a value, such as ship:Ada'],
    ['order=most', 'it has an unknown field: order'],
    ['most=0', 'most has to be a whole number from 1 to 1,000'],
    ['most=many', 'most has to be a whole number from 1 to 1,000'],
    ['olderThan=x', 'olderThan has to be the number that a page gave'],
    ['colour=red', 'it has an unknown field: colour'],
  ])('is refused for %s', (query, refused) => {
    expect(asked(query)).toEqual({ refused })
  })
})

const ofFaults = (query: string) => LinesQuestion.ofFaults(new URLSearchParams(query))

describe('a question about faults', () => {
  it('can ask for another order, and for those that were set aside', () => {
    expect(ofFaults('')).toMatchObject({ read: { order: 'last', withAll: false } })
    expect(ofFaults('order=most&all=yes&not-from=jobs')).toMatchObject({
      read: { order: 'most', withAll: true, notFrom: ['jobs'] },
    })
  })

  it.each([
    ['order=first', 'order has to be last, most or newest'],
    ['all=no', 'all has to be yes'],
    ['field=ship:Ada', 'it has an unknown field: field'],
  ])('is refused for %s', (query, refused) => {
    expect(ofFaults(query)).toEqual({ refused })
  })
})

const ofOne = (query: string) => LinesQuestion.ofOneFault(new URLSearchParams(query))

describe('a question about one fault', () => {
  it.each([
    ['', { is: 'latest' }],
    ['line=first', { is: 'first' }],
    ['line=7', { is: 'this', number: 7 }],
    ['before=7', { is: 'before', number: 7 }],
    ['after=7', { is: 'after', number: 7 }],
  ])('means one of its lines by %s', (query, which) => {
    expect(ofOne(query)).toMatchObject({ read: { looked: { which, around: 'same', earlier: 10 } } })
  })

  it('keeps what it asks of the line apart from what the list was asked', () => {
    const query = 'within=7d&all=yes&line=7&around=every&earlier=50&later=75'

    expect(ofOne(query)).toMatchObject({
      read: {
        asked: { within: '7d', withAll: true },
        looked: {
          around: 'every',
          earlier: 50,
          later: 75,
          query: [
            ['line', '7'],
            ['around', 'every'],
            ['earlier', '50'],
            ['later', '75'],
          ],
        },
      },
    })
    expect(LinesQuestion.ofItsList(new URLSearchParams(query))).toEqual([
      ['within', '7d'],
      ['all', 'yes'],
    ])
  })

  it.each([
    ['line=last', 'line has to be the number of a line, or first'],
    ['before=7&after=8', 'it has to ask for one of line, before and after'],
    ['around=all', 'around has to be same or every'],
    ['earlier=501', 'earlier has to be a whole number from 1 to 500'],
    ['order=first', 'order has to be last, most or newest'],
  ])('is refused for %s', (query, refused) => {
    expect(ofOne(query)).toEqual({ refused })
  })
})

describe('a question about one line', () => {
  it('has the lines around it, and what the list was asked', () => {
    const query = 'field=ship:Ada&around=same&later=50'

    expect(LinesQuestion.ofOneLine(new URLSearchParams(query))).toMatchObject({
      read: {
        around: 'same',
        earlier: 10,
        later: 50,
        query: [
          ['around', 'same'],
          ['later', '50'],
        ],
      },
    })
    expect(LinesQuestion.ofOneLine(new URLSearchParams())).toEqual({
      read: { around: 'same', earlier: 10, later: 10, query: [] },
    })
    expect(LinesQuestion.ofOneLine(new URLSearchParams('line=7'))).toEqual({
      refused: 'it has an unknown field: line',
    })
  })
})
