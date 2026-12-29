import type { LogLineShown } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { LinesQuestion } from './lines-question.ts'
import { LogText } from './log-text.ts'

const now = Date.parse('2026-12-26T10:00Z')

const since = (query: string) => {
  const reading = LinesQuestion.ofLines(new URLSearchParams(query))
  return 'read' in reading && LogText.question(reading.read, now).since
}

describe('the time of a question', () => {
  it('is all that is kept, or what somebody names', () => {
    expect(since('')).toBeNull()
    expect(since('within=1h')).toBe(now - 3_600_000)
    expect(since('within=1h&since=2026-12-26')).toBe(Date.parse('2026-12-26'))
  })
})

describe('the answer', () => {
  const rest = { number: 1, fault: null, part: null, fields: {}, fieldsAt: null }
  const lines: readonly LogLineShown[] = [
    {
      ...rest,
      at: Date.parse('2026-12-26T10:00:00.123Z'),
      level: 'error',
      from: 'api',
      line: 'refused',
    },
    {
      ...rest,
      at: Date.parse('2026-12-26T10:00:01Z'),
      level: 'info',
      from: 'web',
      line: 'two\nlines',
    },
  ]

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
