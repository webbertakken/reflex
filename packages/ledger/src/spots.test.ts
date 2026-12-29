import { SourceMap } from '@reflex/spots'
import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const DAY = 86_400_000
const now = Date.UTC(2026, 11, 26, 12)

/** Its known words keep the errors of several files in one problem. */
const words = 'the board is gone'
const vocabulary = { users: 'visits', steps: ['/'], sentences: [{ words, owner: 'project' }] }

/** Line 1: src/board.ts, line 1, then react from column 5, then src/board.ts, line 3, from column 9. */
const map = {
  version: 3,
  sources: ['webpack://tram/./src/board.ts', 'webpack://tram/./node_modules/react/index.js'],
  mappings: 'AAAA,ICAA,IDEA',
}

const blocksOf = (text: object) => {
  const reading = SourceMap.blocks(JSON.stringify(text))
  if ('refused' in reading) throw new Error(reading.refused)
  return reading.read
}

const mapped = (text: object) => ({ digest: JSON.stringify(text), blocks: blocksOf(text) })

const open = () => {
  const { publish, kept } = Ledger.open(memory(), { atHome: false })
  publish(JSON.stringify(vocabulary), now)
  const ledger = kept()
  if (ledger === null) throw new Error('nothing was published')

  return {
    ...ledger,
    handOver: (version: string, file = 'main.js', at = now) =>
      ledger.keepMap(version, file, mapped(map), at),
    /** An error of a server that runs from its source. */
    breaksInSource: (at: readonly string[], hasKey = true) =>
      ledger.take(
        JSON.stringify({
          place: 'server',
          version: '1.0.0',
          by: 'person',
          errors: [{ step: '/', at }],
        }),
        now,
        Infinity,
        hasKey,
      ),
    breaks: (version: string, at?: readonly string[], when = now) =>
      ledger.take(
        JSON.stringify({
          place: 'browser',
          version,
          by: 'person',
          errors: [{ step: '/', words, ...(at && { at }) }],
        }),
        when,
      ),
    spots: () => ledger.problem(1)?.spots,
  }
}

describe('where an error arose', () => {
  it('is told in the code of the makers, for each version, the most common first', () => {
    const { handOver, breaks, spots } = open()
    handOver('1.0.0')
    handOver('1.0.1')
    breaks('1.0.0', ['main.js:1:2'])
    breaks('1.0.1', ['main.js:1:10'])
    breaks('1.0.1', ['main.js:1:900'])

    expect(spots()).toEqual([
      { file: 'src/board.ts', line: 3, version: '1.0.1', errors: 2 },
      { file: 'src/board.ts', line: 1, version: '1.0.0', errors: 1 },
    ])
  })

  it('is the first spot that is not in the code of somebody else, when there is one', () => {
    const { handOver, breaks, spots } = open()
    handOver('1.0.0')
    breaks('1.0.0', ['main.js:1:6', 'main.js:1:10', 'main.js:1:1'])
    breaks('1.0.0', ['main.js:2:1', 'main.js:1:6'])
    breaks('1.0.0', ['main.js:1:6'])

    expect(spots()).toEqual([
      { file: 'node_modules/react/index.js', line: 1, version: '1.0.0', errors: 2 },
      { file: 'src/board.ts', line: 3, version: '1.0.0', errors: 1 },
    ])
  })

  it('is told of ten spots at most', () => {
    const { keepMap, breaks, spots } = open()
    keepMap('1.0.0', 'main.js', mapped({ ...map, mappings: Array(12).fill('AACA').join(';') }), now)
    for (let line = 1; line <= 12; line++) breaks('1.0.0', [`main.js:${line}:1`])

    expect(spots()).toHaveLength(10)
  })

  it('is found in the right one of many blocks', () => {
    const { keepMap, breaks, spots } = open()
    const mappings = `${'AAAA,IACA,'.repeat(2500)};AAAA`.replace(',;', ';')
    keepMap('1.0.0', 'main.js', mapped({ ...map, mappings }), now)
    for (const spot of ['main.js:1:7997', 'main.js:1:8001', 'main.js:2:1']) breaks('1.0.0', [spot])

    expect(spots()?.map(({ line }) => line)).toEqual([2000, 2001, 2501])
  })

  it.each([
    ['a version', '1.0.1', 'main.js:1:1'],
    ['a file', '1.0.0', 'other.js:1:1'],
    ['a line', '1.0.0', 'main.js:2:1'],
  ])('is not told of %s that no source map tells of, and the error counts', (_, version, spot) => {
    const { handOver, breaks, problem } = open()
    handOver('1.0.0')

    expect(breaks(version, [spot])).toMatchObject({ counted: true, unmapped: version })
    expect(problem(1)).toMatchObject({ errors: 1, spots: [] })
  })

  it('is missing only from an error that says something of it', () => {
    const { handOver, breaks } = open()
    handOver('1.0.0')

    expect(breaks('1.0.0', ['main.js:1:1'])).toMatchObject({ unmapped: null })
    expect(breaks('1.0.1')).toMatchObject({ unmapped: null })
    expect(breaks('1.0.1', [])).toMatchObject({ unmapped: null })
  })
})

// docs/specs/007-problems/spots.md, "Code that runs as it is"
describe('an error of a server that runs from its source', () => {
  it('tells its line without a source map, and its file tells it apart', () => {
    const { breaksInSource, problem } = open()
    const inPier = 'node_modules/pier/index.ts:1:2'
    expect(breaksInSource([inPier, 'src/seats.ts:12:3'])).toMatchObject({ unmapped: null })
    breaksInSource(['src/seats.ts:40:1'])
    breaksInSource(['src/orders.ts:7:7'])
    breaksInSource([inPier])

    expect([1, 2, 3].map((number) => problem(number))).toMatchObject([
      { file: 'src/seats.ts', errors: 2, spots: [{ line: 12 }, { line: 40 }] },
      { file: 'src/orders.ts', errors: 1, spots: [{ line: 7, version: '1.0.0' }] },
      { file: null, errors: 1, spots: [{ file: 'node_modules/pier/index.ts' }] },
    ])
  })

  it('tells none without a key, for a stranger could write a name there', () => {
    const { breaksInSource, problem } = open()

    expect(breaksInSource(['buy/coal.ts:1:2'], false)).toMatchObject({ unmapped: '1.0.0' })
    expect(problem(1)).toMatchObject({ file: null, errors: 1, spots: [] })
  })
})

describe('a source map', () => {
  it('takes the place of the one before it, of the same file and version', () => {
    const { handOver, keepMap, breaks, spots } = open()
    handOver('1.0.0')
    handOver('1.0.0', 'other.js')
    keepMap('1.0.0', 'main.js', { digest: 'of nothing', blocks: [] }, now)

    expect(breaks('1.0.0', ['main.js:1:1'])).toMatchObject({ unmapped: '1.0.0' })
    expect(breaks('1.0.0', ['other.js:1:1'])).toMatchObject({ unmapped: null })
    expect(spots()).toHaveLength(1)
  })

  it('goes 30 days after the last message of its version', () => {
    const { handOver, breaks, sweep, spots } = open()
    handOver('1.0.0')
    breaks('1.0.0', ['main.js:1:1'], now + 10 * DAY)

    expect(sweep(now + 30 * DAY)).toBe(now + 40 * DAY)
    expect(breaks('1.0.0', ['main.js:1:1'], now + 39 * DAY)).toMatchObject({ unmapped: null })
    expect(sweep(now + 68 * DAY)).toBe(now + 69 * DAY)
    expect(spots()).toHaveLength(1)

    expect(sweep(now + 69 * DAY)).toBeNull()
    expect(spots()).toEqual([])
    expect(breaks('1.0.0', ['main.js:1:1'], now + 69 * DAY)).toMatchObject({ unmapped: '1.0.0' })
  })

  it('is kept once for every version that has the same packed file', () => {
    const { handOver, announceMaps, breaks, sweep, spots } = open()
    const files = { 'main.js': JSON.stringify(map), 'other.js': 'another' }
    expect(announceMaps('1.0.0', files, now)).toEqual({ wanted: ['main.js', 'other.js'] })
    handOver('1.0.0')

    expect(announceMaps('1.0.1', files, now + 20 * DAY)).toEqual({ wanted: ['other.js'] })
    expect(breaks('1.0.1', ['main.js:1:10'])).toMatchObject({ unmapped: null })
    expect(spots()).toMatchObject([{ file: 'src/board.ts', line: 3, version: '1.0.1' }])
    sweep(now + 30 * DAY)
    expect(announceMaps('1.0.2', files, now + 30 * DAY)).toEqual({ wanted: ['other.js'] })
    sweep(now + 60 * DAY)
    expect(announceMaps('1.0.3', files, now + 60 * DAY)).toEqual({
      wanted: ['main.js', 'other.js'],
    })
  })

  it('goes 30 days after it was handed over, when its version never told anything', () => {
    const { handOver, sweep } = open()
    handOver('1.0.0')

    expect(sweep(now + 30 * DAY - 1)).toBe(now + 30 * DAY)
    expect(sweep(now + 30 * DAY)).toBeNull()
  })
})
