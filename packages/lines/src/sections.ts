import { CodeAround } from './code-around.ts'
import { StackPlace } from './stack-place.ts'

/** A place of the makers, with the rows around it when they came with the line. */
export type PlaceWithCode = StackPlace & { readonly code: readonly CodeRow[] }

/** Places in the code that stand together: those of the makers, or the rows of others. */
export type StackRun =
  | { readonly isOwn: true; readonly places: readonly PlaceWithCode[] }
  | { readonly isOwn: false; readonly rows: readonly string[] }

export type CodeRow = {
  readonly number: number
  readonly text: string
  /** Whether it is the row that is meant. */
  readonly isMarked: boolean
}

/** A piece of a line, read as what it is. */
export type Section =
  | { readonly is: 'said'; readonly rows: readonly string[] }
  | { readonly is: 'stack'; readonly runs: readonly StackRun[] }
  | { readonly is: 'steps'; readonly steps: readonly string[] }
  | { readonly is: 'code'; readonly rows: readonly CodeRow[] }
  | {
      readonly is: 'crash'
      readonly said: string
      readonly version: string
      readonly platform: string
      readonly rest: readonly string[]
    }

type Kind = Exclude<Section['is'], 'crash'>
type Piece = { readonly is: Kind; readonly rows: readonly string[] }

const STACK = /^\s*at\s/
const CALL_LOG = /^\s*Call log:\s*$/
const STEP = /^\s+- (.*)$/
const CODE = /^\s*(>)?\s*(\d+) \| ?(.*)$/
const CARET = /^\s*\| *\^+\s*$/
const CRASH_REPORT = /^([A-Z]\w*) v(\d[\w.-]*) \([\da-f]+\) (.+)$/
const PANIC = /^\s*panic\b/

const kindOf = (row: string, before: Kind): Kind => {
  if (StackPlace.read(row, []) !== null || (before === 'stack' && STACK.test(row))) return 'stack'
  if (CALL_LOG.test(row) || (before === 'steps' && STEP.test(row))) return 'steps'
  if (CODE.test(row) || (before === 'code' && CARET.test(row))) return 'code'
  return 'said'
}

const piecesOf = (rows: readonly string[]): readonly Piece[] =>
  rows.reduce<readonly Piece[]>((pieces, row) => {
    const last = pieces.at(-1)
    const is = kindOf(row, last?.is ?? 'said')
    return last?.is === is
      ? [...pieces.slice(0, -1), { is, rows: [...last.rows, row] }]
      : [...pieces, { is, rows: [row] }]
  }, [])

const isFilled = (row: string): boolean => row.trim() !== ''

const withoutEmptyEnds = (rows: readonly string[]): readonly string[] => {
  return rows.slice(Math.max(0, rows.findIndex(isFilled)), rows.findLastIndex(isFilled) + 1)
}

const rowsAt = (
  place: StackPlace,
  folders: readonly string[],
  code: readonly CodeAround[],
): readonly CodeRow[] => {
  const its = CodeAround.at(place, folders, code)
  return (its?.rows ?? []).map((text, nth) => {
    const number = Number(its?.first) + nth
    return { number, text, isMarked: number === place.line }
  })
}

const runsOf = (
  rows: readonly string[],
  folders: readonly string[],
  code: readonly CodeAround[],
): readonly StackRun[] =>
  rows.reduce<readonly StackRun[]>((runs, row) => {
    const read = StackPlace.read(row, folders)
    const place = read && { ...read, code: rowsAt(read, folders, code) }
    const [before, last] = [runs.slice(0, -1), runs.at(-1)]
    if (place?.isOwn === true) {
      return last?.isOwn === true
        ? [...before, { isOwn: true, places: [...last.places, place] }]
        : [...runs, { isOwn: true, places: [place] }]
    }
    return last?.isOwn === false
      ? [...before, { isOwn: false, rows: [...last.rows, row.trim()] }]
      : [...runs, { isOwn: false, rows: [row.trim()] }]
  }, [])

const found = <Read>(
  pattern: RegExp,
  rows: readonly string[],
  read: (of: RegExpExecArray) => Read,
) =>
  rows.flatMap((row) => {
    const parts = pattern.exec(row)
    return parts === null ? [] : [read(parts)]
  })

const sectionOf = (
  { is, rows }: Piece,
  folders: readonly string[],
  code: readonly CodeAround[],
): Section => {
  if (is === 'stack') return { is, runs: runsOf(rows, folders, code) }
  if (is === 'steps') return { is, steps: found(STEP, rows, ([, step]) => String(step)) }
  if (is === 'said') return { is, rows: withoutEmptyEnds(rows) }
  return {
    is,
    rows: found(CODE, rows, ([, mark, number, text]) => ({
      number: Number(number),
      text: String(text),
      isMarked: mark !== undefined,
    })),
  }
}

const crashOf = (rows: readonly string[]): Section | null => {
  const [report] = found(CRASH_REPORT, rows, ([first, name, version, platform]) => ({
    first,
    version: `${name} ${version}`,
    platform: String(platform),
  }))
  if (report === undefined) return null

  const { first, version, platform } = report
  const said = rows.find((row) => PANIC.test(row)) ?? first
  const rest = rows.filter((row) => row !== first && row !== said)
  return { is: 'crash', said: said.trim(), version, platform, rest: withoutEmptyEnds(rest) }
}

const isThere = (section: Section): boolean =>
  section.is === 'said'
    ? section.rows.length > 0
    : section.is !== 'steps' || section.steps.length > 0

/** A line in the pieces that a person reads: docs/specs/004-interface-design/pages.md, "A line". */
export const Sections = {
  of: (
    line: string,
    folders: readonly string[],
    code: readonly CodeAround[] = [],
  ): readonly Section[] => {
    const rows = line.split('\n')
    const crash = crashOf(rows)
    return crash === null
      ? piecesOf(rows)
          .map((piece) => sectionOf(piece, folders, code))
          .filter(isThere)
      : [crash]
  },
} as const
