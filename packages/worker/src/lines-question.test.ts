import { describe, expect, it } from 'vitest'
import { LinesQuestion } from './lines-question.ts'

const asked = (query: string) => LinesQuestion.read(new URLSearchParams(query))

const nothing = {
  within: null,
  since: null,
  until: null,
  levels: [],
  from: [],
  notFrom: [],
  words: null,
  fields: [],
  order: 'last',
  withAll: false,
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
      &not-from=jobs&words=refused&field=ship:Ada: 2&not-field=part:berths&order=most&all=yes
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
        order: 'most',
        withAll: true,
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
    ['order=first', 'order has to be last, most or newest'],
    ['all=no', 'all has to be yes'],
    ['most=0', 'most has to be a whole number from 1 to 1,000'],
    ['most=many', 'most has to be a whole number from 1 to 1,000'],
    ['olderThan=x', 'olderThan has to be the number that a page gave'],
    ['colour=red', 'it has an unknown field: colour'],
  ])('is refused for %s', (query, refused) => {
    expect(asked(query)).toEqual({ refused })
  })
})
