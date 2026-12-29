import { describe, expect, it } from 'vitest'
import { FaultWords } from './fault-words.ts'

describe('the words of a fault', () => {
  it.each([
    ['at 2026-12-29T02:20:01.123Z it stopped', 'at <ts> it stopped'],
    ['at 2026-12-29 02:20:01,5+01:00 it stopped', 'at <ts> it stopped'],
    ['ship 0f8fad5b-d9cb-469f-a165-70867728950e left', 'ship <uuid> left'],
    ['asked https://harbour.example/a?b=1 twice', 'asked <url> twice'],
    ['see https://svelte.dev/e/state_unsafe', 'see https://svelte.dev/e/state_unsafe'],
    ['GET /api/ships/12?full=yes: refused', 'GET <path> refused'],
    ['no ./berths.json and no ~/a/b', 'no <path> and no <path>'],
    ['dial 10.0.0.7:4310 failed', 'dial <ip> failed'],
    ['at 0xDEAD in 3f2a9c1', 'at <hex> in <hex>'],
    [
      `berth "North \\"1\\"" of 'Ada' isn't free, it's taken`,
      "berth <str> of <str> isn't free, it's taken",
    ],
    ['took 1.5s of 200ms, 40% and 3GiB', 'took <num> of <num>, <num> and <num>'],
    ['v2 of berth7 has 12 ships', 'v2 of berth7 has <num> ships'],
  ])('have a blank for what changes: %s', (row, words) => {
    expect(FaultWords.of(row)).toBe(words)
  })

  it('are 300 characters at most', () => {
    expect(FaultWords.of('no room '.repeat(100))).toHaveLength(300)
  })

  it('are told apart from their blanks', () => {
    expect(FaultWords.parts('<num> ships at <path>')).toEqual([
      { text: '<num>', isBlank: true },
      { text: ' ships at ', isBlank: false },
      { text: '<path>', isBlank: true },
    ])
  })
})
