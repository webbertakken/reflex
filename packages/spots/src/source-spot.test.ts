import { describe, expect, it } from 'vitest'
import { SourceSpot } from './source-spot.ts'

// docs/specs/007-problems/spots.md, "Code that runs as it is"
describe('the spots of a server that runs from its source', () => {
  it('are those below its folder, by their path from there', () => {
    const stack = `Error: no seat for anna
    at sell (/home/anna/tram/src/seats.ts:12:3)
    at async /home/anna/tram/src/orders/[order].tsx:7:21
    at new Seat (file:///home/anna/tram/src/seat.mts:5:9)
    at read (/home/anna/tram/node_modules/pier/src/index.ts:1:2)
    at listen (/home/anna/tram/dist/server.js:1:20480)
    at read (/home/anna/ferry/src/seats.ts:5:6)
    at up (/home/anna/tram/../ferry/seats.ts:5:6)
    at new Promise (<anonymous>)
    at processTicksAndRejections (native:7:39)
    at fetch (node:internal/deps/undici:1:2)`

    expect(SourceSpot.spotsIn(stack, 'Error: no seat for anna', '/home/anna/tram')).toEqual([
      'src/seats.ts:12:3',
      'src/orders/[order].tsx:7:21',
      'src/seat.mts:5:9',
      'node_modules/pier/src/index.ts:1:2',
    ])
  })

  it.each([
    ['of Windows', String.raw`at sell (C:\tram\src\seats.ts:12:3)`, 'C:\\tram'],
    ['of Windows as an address', 'at sell (file:///C:/tram/src/seats.ts:12:3)', 'C:\\tram\\'],
    ['with a blank in its folder', 'at file:///srv/my%20tram/src/seats.ts:12:3', '/srv/my tram'],
    ['in the topmost folder', 'at /src/seats.ts:12:3', '/'],
  ])('are read from a path %s', (_, call, folder) => {
    expect(SourceSpot.spotsIn(`Error: no\n    ${call}`, 'Error: no', folder)).toEqual([
      'src/seats.ts:12:3',
    ])
  })

  it('are never read from the words of the error', () => {
    const words = 'Error: no\n    at /tram/anna.ts:1:2'

    expect(SourceSpot.spotsIn(`${words}\n    at /tram/a.ts:2:9`, words, '/tram')).toEqual([
      'a.ts:2:9',
    ])
  })

  it('are read as well when the words changed after it was thrown', () => {
    expect(
      SourceSpot.spotsIn('Error: a\n/tram/b.ts:1:1\n    at /tram/a.ts:2:9', 'Error: b', '/tram'),
    ).toEqual(['a.ts:2:9'])
  })

  it('leave out an address that nobody can read, and what has a blank below the folder', () => {
    const stack = `Error: no
    at file:///tram/%E0%A4%A.ts:1:2
    at /tram/the word of anna.ts:1:2`

    expect(SourceSpot.spotsIn(stack, 'Error: no', '/tram')).toEqual([])
  })

  it('are ten at most', () => {
    const calls = Array.from({ length: 12 }, (_, nth) => `    at /tram/a.ts:${nth + 1}:1`)

    expect(SourceSpot.spotsIn(['Error: no', ...calls].join('\n'), 'Error: no', '/tram')).toEqual(
      calls.slice(0, 10).map((call) => call.slice('    at /tram/'.length)),
    )
  })
})

describe('a spot in the source', () => {
  it.each(['src/a.ts', 'a.cts', 'src/routes/(shop)/[...rest]/a-b.tsx', 'page.jsx'])(
    'can be in %s',
    (file) => {
      expect(SourceSpot.read(`${file}:42:7`)).toEqual({ file, line: 42, column: 7 })
      expect(SourceSpot.isIn({ file })).toBe(true)
    },
  )

  it.each([
    'src/a.js',
    'src/a.ts.map',
    '/src/a.ts',
    '../src/a.ts',
    'src/../a.ts',
    'a word of anna.ts',
    `${'a'.repeat(200)}.ts`,
  ])('is not in %j', (file) => {
    expect(SourceSpot.read(`${file}:42:7`)).toBeNull()
    expect(SourceSpot.isIn({ file })).toBe(false)
  })
})
