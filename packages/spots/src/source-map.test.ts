import { describe, expect, it } from 'vitest'
import { SourceMap, type Block } from './source-map.ts'

const map = (mappings: string, sources: readonly (string | null)[] = ['src/board.ts', 'b.ts']) =>
  JSON.stringify({ version: 3, sources, names: [], mappings, sourcesContent: ['a secret'] })

const blocksOf = (text: string): readonly Block[] => {
  const reading = SourceMap.blocks(text)
  if ('refused' in reading) throw new Error(reading.refused)
  return reading.read
}

const find = (text: string, line: number, column: number) => {
  const [block] = blocksOf(text)
  return block === undefined ? null : SourceMap.find(block, { line, column })
}

describe('a source map', () => {
  // Columns 1, 5 and 9 of line 1; column 3 of line 3.
  const mappings = 'AAAA,IACA,ICcA;;EDfA'

  it.each([
    [1, 1, 'src/board.ts', 1],
    [1, 4, 'src/board.ts', 1],
    [1, 5, 'src/board.ts', 2],
    [1, 9, 'b.ts', 16],
    [1, 900, 'b.ts', 16],
    [3, 3, 'src/board.ts', 1],
  ])('says where line %i, column %i came from', (line, column, file, itsLine) => {
    expect(find(map(mappings), line, column)).toEqual({ file, line: itsLine })
  })

  it.each([
    [2, 1],
    [3, 2],
    [4, 1],
  ])('knows nothing of line %i, column %i', (line, column) => {
    expect(find(map(mappings), line, column)).toBeNull()
  })

  it('reads a number of any length', () => {
    // 20,480 columns on, and 1,000 lines.
    expect(find(map('AAAA,ggoBAw+BA'), 1, 20_480)).toEqual({ file: 'src/board.ts', line: 1 })
    expect(find(map('AAAA,ggoBAw+BA'), 1, 20_481)).toEqual({ file: 'src/board.ts', line: 1001 })
  })

  it('knows nothing of what the packer added, nor of an empty file', () => {
    expect(find(map('AAAA,I,IACA'), 1, 6)).toBeNull()
    expect(find(map('AAAA,I,IACA'), 1, 9)).toEqual({ file: 'src/board.ts', line: 2 })
    expect(find(map(''), 1, 1)).toBeNull()
  })

  it('goes on in a line for as long as nothing changes, so little of it is kept', () => {
    expect(blocksOf(map('AAAA,IAAC,IAAC,ICAA'))[0]?.runs).toHaveLength(2)
    expect(blocksOf(map('AAAA;AAAA'))[0]?.runs).toHaveLength(2)
  })

  it('keeps none of the code', () => {
    expect(JSON.stringify(blocksOf(map(mappings)))).not.toContain('secret')
  })

  it('is kept in blocks, each with the files that it names', () => {
    const lines = Array.from({ length: 4500 }, (_, nth) => (nth === 4400 ? 'ACCA' : 'AACA'))
    const blocks = blocksOf(map(lines.join(';')))

    expect(
      blocks.map(({ line, column, files, runs }) => [line, column, files, runs.length]),
    ).toEqual([
      [1, 1, ['src/board.ts'], 2000],
      [2001, 1, ['src/board.ts'], 2000],
      [4001, 1, ['src/board.ts', 'b.ts'], 500],
    ])
    expect(blocks[1] && SourceMap.find(blocks[1], { line: 2500, column: 7 })).toEqual({
      file: 'src/board.ts',
      line: 2501,
    })
  })

  it.each([
    ['webpack://tram/./src/board.ts', 'src/board.ts'],
    ['webpack:///src/board.ts?4f2a', 'src/board.ts'],
    ['../../src/board.ts', 'src/board.ts'],
    ['webpack://tram/../src/theme.ts', '../src/theme.ts'],
    ['webpack://tram/./../../kit/./src/bell.ts', '../../kit/src/bell.ts'],
    ['webpack://tram/src/../board.ts', 'src/board.ts'],
    ['/src//board.ts', 'src/board.ts'],
    [null, 'unknown'],
  ])('names the source %s as %s', (source, file) => {
    expect(find(map('AAAA', [source]), 1, 1)).toEqual({ file, line: 1 })
  })

  it('names a source that it does not have as unknown', () => {
    expect(find(map('AAAA', []), 1, 1)).toEqual({ file: 'unknown', line: 1 })
  })

  it.each([
    ['no JSON', 'it has to be JSON'],
    ['[]', 'version has to be that of a source map'],
    ['{"version":2}', 'version has to be 3'],
    ['{"version":3,"sections":[]}', 'sources has to be that of a source map'],
    ['{"version":3,"sources":[]}', 'mappings has to be that of a source map'],
    [map('A!'), 'mappings has to be that of a source map'],
    [map('AA'), 'mappings has to be that of a source map'],
    [map('AAA,A'), 'mappings has to be that of a source map'],
    [map('AAAAAA'), 'mappings has to be that of a source map'],
    [map('g'), 'mappings has to be that of a source map'],
    [map('gggggggA'), 'mappings has to be that of a source map'],
  ])('is refused when it is none: %s', (text, why) => {
    const reading = SourceMap.blocks(text)
    expect('refused' in reading && reading.refused).toContain(why)
  })
})

describe('a spot', () => {
  it.each([
    ['src/board.ts', true],
    ['src/node_modules.ts', true],
    ['src/webpack/plugin.ts', true],
    ['node_modules/react/index.js', false],
    ['.yarn/x/node_modules/react/index.js', false],
    ['webpack/bootstrap', false],
    ['../src/theme.ts', false],
    ['..src/theme.ts', true],
  ])('in %s is of the makers themselves: %s', (file, isOwn) => {
    expect(SourceMap.isOwn({ file, line: 1 })).toBe(isOwn)
  })
})
