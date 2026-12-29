import { Secrets } from './secrets.ts'
import { StackPlace } from './stack-place.ts'
import { numberOfText } from './text-number.ts'

/** Of how many places a line has the code. */
const MOST = 5

/** Rows of code around a place, as they were when a line named it: docs/specs/011-logs/logs.md, "Code". */
export type CodeAround = {
  readonly file: string
  /** The row that is meant. */
  readonly line: number
  /** The number of the first of its rows. */
  readonly first: number
  readonly rows: readonly string[]
}

/** The code at a place of a line, or null when none came with that. */
const at = (
  { folder, file, line }: Pick<StackPlace, 'folder' | 'file' | 'line'>,
  folders: readonly string[],
  all: readonly CodeAround[],
): CodeAround | null =>
  all.find((code) => {
    const its = StackPlace.namedFrom(folders, code.file)
    return code.line === line && its.file === file && (its.folder ?? folder) === folder
  }) ?? null

export const CodeAround = {
  at,

  withoutSecrets: (code: CodeAround): CodeAround => ({
    ...code,
    rows: Secrets.blank(code.rows.join('\n')).split('\n'),
  }),

  /** The number of these rows at this place, which others have only by a chance of nothing. */
  key: ({ file, line, first, rows }: CodeAround): number =>
    numberOfText([file, line, first, ...rows].join('\0')),

  /** That of the makers' own places in a line, the last call first. */
  ofLine: (
    line: string,
    folders: readonly string[],
    all: readonly CodeAround[],
  ): readonly CodeAround[] => {
    if (all.length === 0) return []
    const found = line.split('\n').flatMap((row) => {
      const place = StackPlace.read(row, folders)
      const code = place?.isOwn === true ? at(place, folders, all) : null
      return code === null ? [] : [code]
    })
    return [...new Set(found)].slice(0, MOST)
  },
} as const
