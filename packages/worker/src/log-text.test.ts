import { describe, expect, it } from 'vitest'
import { LogText } from './log-text.ts'

const asked = (query: string) => LogText.question(new URLSearchParams(query))

// logs.md, "What can be asked"
describe('a question about logs', () => {
  it('asks for the last hundred lines when it says nothing else', () => {
    expect(asked('')).toEqual({
      read: {
        since: null,
        until: null,
        level: 'debug',
        from: null,
        words: null,
        olderThan: null,
        most: 100,
      },
    })
  })

  it('can ask for all of it together', () => {
    const query =
      'since=2026-12-26T10:00Z&until=2026-12-26&level=warn&from=api&words=refused&olderThan=7&most=5'

    expect(asked(query)).toEqual({
      read: {
        since: Date.parse('2026-12-26T10:00Z'),
        until: Date.parse('2026-12-26'),
        level: 'warn',
        from: 'api',
        words: 'refused',
        olderThan: 7,
        most: 5,
      },
    })
  })

  it.each([
    ['since=yesterday', 'since has to be a moment, such as 2026-12-26T10:00Z'],
    ['until=', 'until has to be a moment, such as 2026-12-26T10:00Z'],
    ['level=loud', 'level has to be debug, info, warn or error'],
    ['words=ab', 'words has to be 3 characters or more'],
    ['most=0', 'most has to be a whole number from 1 to 1,000'],
    ['most=1001', 'most has to be a whole number from 1 to 1,000'],
    ['most=many', 'most has to be a whole number from 1 to 1,000'],
    ['olderThan=x', 'olderThan has to be the number that a page gave'],
    ['colour=red', 'it has an unknown field: colour'],
  ])('is refused for %s', (query, refused) => {
    expect(asked(query)).toEqual({ refused })
  })
})

describe('the answer', () => {
  const lines = [
    { at: Date.parse('2026-12-26T10:00:00.123Z'), level: 'error', from: 'api', line: 'refused' },
    { at: Date.parse('2026-12-26T10:00:01Z'), level: 'info', from: 'web', line: 'two\nlines' },
  ] as const

  it('is a line for each, with its moment in UTC', () => {
    expect(LogText.of({ lines, olderThan: null }, new URLSearchParams())).toBe(
      '2026-12-26T10:00:00.123Z error api: refused\n2026-12-26T10:00:01.000Z info web: two\nlines\n',
    )
  })

  it('begins with how to ask for what came before it', () => {
    const page = LogText.of({ lines, olderThan: 7 }, new URLSearchParams('words=a b&olderThan=9'))

    expect(page.split('\n')[0]).toBe('Older lines: ?words=a+b&olderThan=7')
  })

  it('says so when there is none', () => {
    expect(LogText.of({ lines: [], olderThan: null }, new URLSearchParams())).toBe(
      'No line is like that.\n',
    )
  })
})
