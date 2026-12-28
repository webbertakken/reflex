import { Reader, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import { readBase64Numbers } from './base64-numbers.ts'
import type { PackedSpot } from './packed-spot.ts'

/** So few that a block is read in a moment, however large its map is. */
const MOST_OF_A_BLOCK = 2000

/** A file of a run that the makers wrote nothing of, such as what a packer adds. */
const NO_FILE = -1

/** A file of a run that its map does not name. */
const UNKNOWN_FILE = Infinity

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

const WHAT = 'has to be that of a source map'
const VERSION = { version: v.literal(3, 'has to be 3') }

const MAP = v.object(
  {
    ...VERSION,
    sources: v.array(v.nullable(v.string()), 'has to be a list'),
    mappings: v.string('has to be a text'),
  },
  WHAT,
)

const IS_A_PLACE = 'has to be a whole number from 0 on'
const PLACE = v.pipe(v.number(IS_A_PLACE), v.safeInteger(IS_A_PLACE), v.minValue(0, IS_A_PLACE))

/** Where a map of its own begins in the packed file, as some packers write one for each module. */
const SECTION = v.object({ offset: v.object({ line: PLACE, column: PLACE }, WHAT), map: MAP }, WHAT)

const IN_SECTIONS = v.object({ ...VERSION, sections: v.array(SECTION, 'has to be a list') }, WHAT)

const FIELDS: ReadonlySet<string> = new Set([
  ...Object.keys(MAP.entries),
  ...Object.keys(IN_SECTIONS.entries),
  ...Object.keys(SECTION.entries),
  ...Object.keys(SECTION.entries.offset.entries),
])

const read = Reader.ofJson(
  v.lazy((sent) =>
    typeof sent === 'object' && sent !== null && 'sections' in sent ? IN_SECTIONS : MAP,
  ),
  (field) => typeof field === 'number' || FIELDS.has(String(field)),
)

type Sources = v.InferOutput<typeof MAP>
type Section = v.InferOutput<typeof SECTION>

/**
 * The path of a source, however its packer writes it: `webpack://tram/./src/a.ts` is `src/a.ts`. An
 * address like that begins at the makers' own folder, so `..` leads out of it and stays. A path
 * without one begins at the packed file, and there it only leads back. Turbopack calls that folder
 * `[project]`.
 */
const pathOf = (source: string | null): string => {
  const name = (source ?? 'unknown').replace(/[?#].*$/, '')
  const path = name.replace(/^[a-z][a-z+.-]*:\/\/[^/]*\/(?:\[project\]\/)?/, '')
  const parts = path.split('/').filter((part) => !['', '.'].includes(part))
  const inside = parts.filter((part) => part !== '..')

  const isFromTheirFolder = path !== name
  const up = isFromTheirFolder ? parts.findIndex((part) => part !== '..') : 0
  return [...parts.slice(0, up), ...inside].join('/')
}

/** The runs of a map that begins at this place, with its files numbered from `firstFile` on. */
const runsOf = (
  { sources, mappings }: Sources,
  { line: linesBefore, column: columnsBefore }: Section['offset'],
  firstFile: number,
): readonly Run[] | null => {
  const runs: Run[] = []
  let [line, column, file, itsLine] = [linesBefore + 1, columnsBefore + 1, 0, 1]

  const isRead = readBase64Numbers(mappings, {
    segment: ([columns = 0, files, lines = 0]) => {
      column += columns
      file += files ?? 0
      itsLine += lines
      const itsFile = Object.hasOwn(sources, file) ? firstFile + file : UNKNOWN_FILE
      const run: Run =
        files === undefined ? [line, column, NO_FILE, 0] : [line, column, itsFile, itsLine]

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

const START = { line: 0, column: 0 }

const isBefore = (one: Section['offset'], other: Section['offset']): boolean =>
  one.line < other.line || (one.line === other.line && one.column < other.column)

export const SourceMap = {
  /** What is kept of a source map: which lines each part of the packed file came from, and no code. */
  blocks: (text: string): Reading<readonly Block[]> => {
    const reading = read(text)
    if ('refused' in reading) return reading

    const isWhole = 'mappings' in reading.read
    const sections = isWhole ? [{ offset: START, map: reading.read }] : reading.read.sections
    const [parts, paths]: [(readonly Run[])[], string[]] = [[], []]

    for (const [nth, { offset, map }] of sections.entries()) {
      const before = sections[nth - 1]
      if (before && isBefore(offset, before.offset))
        return { refused: 'sections has to be in order' }

      const its = runsOf(map, offset, paths.length)
      if (its === null) return { refused: `mappings ${WHAT}` }

      // What the one before it ended with does not go on in this one.
      if (before) parts.push([[offset.line + 1, offset.column + 1, NO_FILE, 0]])
      parts.push(its)
      paths.push(...map.sources.map(pathOf))
    }

    const runs = parts.flat()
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
  isOwn: ({ file }: Spot): boolean =>
    !/(?:^|\/)node_modules\/|^webpack\/|^\[turbopack\]\/|^\.\.\//.test(file),
} as const
