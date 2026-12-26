import { Reader, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import { readBase64Numbers } from './base64-numbers.ts'
import type { PackedSpot } from './packed-spot.ts'

/** So few that a block is read in a moment, however large its map is. */
const MOST_OF_A_BLOCK = 2000

/** A file of a run that the makers wrote nothing of, such as what a packer adds. */
const NO_FILE = -1

/** A line of the makers' own code, or of a package that they use. */
export type Spot = { readonly file: string; readonly line: number }

/** From this place in a packed file on, up to the next run or the end of its line. */
type Run = readonly [line: number, column: number, file: number, itsLine: number]

/** Some runs of a packed file, from this place on, with the files that they name by number. */
export type Block = {
  readonly line: number
  readonly column: number
  readonly files: readonly string[]
  readonly runs: readonly Run[]
}

const FIELDS = {
  version: v.literal(3, 'has to be 3'),
  sources: v.array(v.nullable(v.string()), 'has to be a list'),
  mappings: v.string('has to be a text'),
}

const read = Reader.ofJson(v.object(FIELDS, 'has to be that of a source map'), (field) =>
  Object.hasOwn(FIELDS, String(field)),
)

/**
 * The path of a source, however its packer writes it: `webpack://tram/./src/a.ts` is `src/a.ts`. An
 * address like that begins at the makers' own folder, so `..` leads out of it and stays. A path
 * without one begins at the packed file, and there it only leads back.
 */
const pathOf = (source: string | null): string => {
  const name = (source ?? 'unknown').replace(/[?#].*$/, '')
  const path = name.replace(/^[a-z][a-z+.-]*:\/\/[^/]*\//, '')
  const parts = path.split('/').filter((part) => !['', '.'].includes(part))
  const inside = parts.filter((part) => part !== '..')

  const isFromTheirFolder = path !== name
  const up = isFromTheirFolder ? parts.findIndex((part) => part !== '..') : 0
  return [...parts.slice(0, up), ...inside].join('/')
}

const runsOf = (mappings: string): readonly Run[] | null => {
  const runs: Run[] = []
  let [line, column, file, itsLine] = [1, 1, 0, 1]

  const isRead = readBase64Numbers(mappings, {
    segment: ([columns = 0, files, lines = 0]) => {
      column += columns
      file += files ?? 0
      itsLine += lines
      const run: Run =
        files === undefined ? [line, column, NO_FILE, 0] : [line, column, file, itsLine]

      const [lineBefore, , ...before] = runs.at(-1) ?? []
      const isOn = lineBefore === line && before[0] === run[2] && before[1] === run[3]
      if (!isOn) runs.push(run)
    },
    line: () => {
      line += 1
      column = 1
    },
  })
  return isRead ? runs : null
}

const blockOf = (runs: readonly Run[], paths: readonly string[]): Block => {
  const numbers = [...new Set(runs.map(([, , file]) => file))].filter((file) => file !== NO_FILE)
  const [[line, column] = [1, 1]] = runs
  return {
    line,
    column,
    files: numbers.map((number) => paths[number] ?? 'unknown'),
    runs: runs.map(([at, from, file, its]) => [at, from, numbers.indexOf(file), its]),
  }
}

export const SourceMap = {
  /** What is kept of a source map: which lines each part of the packed file came from, and no code. */
  blocks: (text: string): Reading<readonly Block[]> => {
    const reading = read(text)
    if ('refused' in reading) return reading

    const { sources, mappings } = reading.read
    const runs = runsOf(mappings)
    if (runs === null) return { refused: 'mappings has to be that of a source map' }

    const paths = sources.map(pathOf)
    const starts = Array.from(
      { length: Math.ceil(runs.length / MOST_OF_A_BLOCK) },
      (_, nth) => nth * MOST_OF_A_BLOCK,
    )
    return {
      read: starts.map((from) => blockOf(runs.slice(from, from + MOST_OF_A_BLOCK), paths)),
    }
  },

  /** Where a packed spot came from, by the last block that begins before it, or null when it is not known. */
  find: ({ files, runs }: Block, { line, column }: Omit<PackedSpot, 'file'>): Spot | null => {
    const run = runs.findLast(([at, from]) => at === line && from <= column)
    const [, , number = NO_FILE, itsLine = 0] = run ?? []
    const file = files[number]
    return file === undefined ? null : { file, line: itsLine }
  },

  /** Whether the makers wrote this, and not somebody whose package they use. */
  isOwn: ({ file }: Spot): boolean => !/(?:^|\/)node_modules\/|^webpack\/|^\.\.\//.test(file),
} as const
