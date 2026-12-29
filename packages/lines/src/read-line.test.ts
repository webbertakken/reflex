import { describe, expect, it } from 'vitest'
import type { Level } from './level.ts'
import { ReadLine } from './read-line.ts'

const read = (
  line: string,
  level: Level = 'error',
  from = 'api',
  folders: readonly string[] = [],
) => ReadLine.of({ level, from, line }, folders)

const stack = (line: number, within = 'moor'): string =>
  `no room\n    at check (node:internal/a:1:2)\n    at ${within} (src/berths.ts:${line}:7)`

describe('a line', () => {
  it('names the part that wrote it, and its fields', () => {
    const line = '[berths] no room for 3 ships {"ship":"Ada","berth":{"side":"north"}}'
    const { part, fieldsAt, fieldsEnd } = read(line)

    expect(part).toBe('berths')
    expect(ReadLine.fields(line, fieldsAt, fieldsEnd)).toEqual({
      ship: 'Ada',
      berth: { side: 'north' },
    })
  })

  it('may name parts of parts', () => {
    expect(read('[harbour] [berths] no room').part).toBe('harbour berths')
    expect(read('[harbour][berths] no room').part).toBe('harbour berths')
  })

  it.each(['no room', '[] no room', 'in [berths] no room'])('may name none: %s', (line) => {
    expect(read(line).part).toBeNull()
  })

  it.each(['no room', 'no {room}', 'no room {', '[1] {"a":1} left', 'list [{"a":1}]', 'a{"b":1}'])(
    'may have no fields: %s',
    (line) => {
      expect(ReadLine.fields(line, read(line).fieldsAt, read(line).fieldsEnd)).toEqual({})
    },
  )

  it('has its fields where the last whole object begins', () => {
    const line = 'berth {north is full {"ship":"Ada"}'
    const { fieldsAt, fieldsEnd } = read(line)

    expect(ReadLine.fields(line, fieldsAt, fieldsEnd)).toEqual({ ship: 'Ada' })
    expect(read('{"ship":"Ada"}').fieldsAt).toBe(0)
  })

  it('has no secret and no colour', () => {
    expect(read('\u001B[31mno room\u001B[0m token=abc').line).toBe('no room token=<redacted>')
  })

  it('is cut where it is too long, and says so', () => {
    expect(read('row\n'.repeat(300)).line).toMatch(/row\n… \(401 characters are left out\)$/)
    expect(read('a'.repeat(70_000)).line).toMatch(/a\n… \(4464 characters are left out\)$/)
  })
})

describe('the fault of a line', () => {
  it('is what a warning or an error says, without what changes', () => {
    expect(read('[berths] no room for 3 ships {"ship":"Ada"}').fault).toMatchObject({
      words: '[berths] no room for <num> ships',
      row: '[berths] no room for 3 ships',
      arose: 'berths',
    })
    expect(read('no room', 'warn').fault?.arose).toBe('api')
  })

  it.each(['info', 'debug'] as const)('is none for %s', (level) => {
    expect(read('no room', level).fault).toBeNull()
  })

  it('arose in the first place of the makers', () => {
    expect(read(stack(41)).fault?.arose).toBe('berths.ts:41 in moor')
    expect(read('no room\n  at src/berths.ts:41:7').fault?.arose).toBe('berths.ts:41')
  })

  it('is the same on another row of that function, and in another process', () => {
    expect(read(stack(52)).fault?.key).toBe(read(stack(41)).fault?.key)
    expect(read(stack(41), 'warn', 'jobs').fault?.key).toBe(read(stack(41)).fault?.key)
  })

  it('is another one elsewhere, or with other words', () => {
    const keys = [
      stack(41),
      stack(41, 'leave'),
      'no room',
      'no room left',
      'no room\n  at src/berths.ts:41:7',
    ].map((line) => read(line).fault?.key)

    expect(new Set(keys).size).toBe(keys.length)
  })

  it('is what went wrong in a report of a crash', () => {
    const report =
      '====================\nBun v1.4.2 (a1b2c3d) Linux x64\npanic(main thread): out of 3 berths'

    expect(read(report).fault?.words).toBe('panic(main thread): out of <num> berths')
  })
})

describe('the first row of a line', () => {
  it('has a part, what it says, and its fields', () => {
    const line = '[berths] [quay 7] no room {"ship":"Ada"}\n  at moor'

    expect(ReadLine.pieces(line, 26)).toEqual({
      part: '[berths] [quay 7] ',
      said: 'no room ',
      fields: '{"ship":"Ada"}',
    })
    expect(ReadLine.pieces('no room', null)).toEqual({ part: '', said: 'no room', fields: '' })
  })
})
