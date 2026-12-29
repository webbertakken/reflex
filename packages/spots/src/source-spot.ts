import type { PackedSpot } from './packed-spot.ts'

/** Those that were called last explain the most. */
const MOST = 10

/** Only a file that no packer writes, for a packed one says nothing without its source map. */
const SOURCE_SPOT =
  /^(?<file>(?!(?:.*\/)?\.\.\/)[\w@~+()[\]-][\w@~+()[\]./-]{0,198}\.(?:[cm]?ts|[jt]sx)):(?<line>\d{1,9}):(?<column>\d{1,9})$/

const IS_CALL = /^\s+at /

/** An address of a file is written as one of the web, with `%20` for a blank. */
const plain = (line: string): string => {
  if (!line.includes('file://')) return line.replaceAll('\\', '/')
  try {
    return decodeURI(line)
  } catch {
    return line
  }
}

/** A line of the makers' own source, which a server names that runs from it: docs/specs/007-problems/spots.md. */
export const SourceSpot = {
  /** Reads one such as `src/orders.ts:42:7`, or gives null when it is none. */
  read: (text: string): PackedSpot | null => {
    const { file, line, column } = SOURCE_SPOT.exec(text)?.groups ?? {}
    return file === undefined ? null : { file, line: Number(line), column: Number(column) }
  },

  /** Whether this is a file that its makers wrote, and that nothing packed. */
  isIn: ({ file }: Pick<PackedSpot, 'file'>): boolean => SOURCE_SPOT.test(`${file}:1:1`),

  /**
   * The spots in a stack that Node or Bun wrote, in the source below this folder, by their path from
   * there. The first lines are the words of the error, and are never read.
   */
  spotsIn: (stack: string, words: string, folder: string): readonly string[] => {
    const root = `${folder.replaceAll('\\', '/').replace(/\/$/, '')}/`
    return (stack.startsWith(words) ? stack.slice(words.length) : stack)
      .split('\n')
      .filter((line) => IS_CALL.test(line))
      .map(plain)
      .filter((line) => line.includes(root))
      .map((line) => line.slice(line.indexOf(root) + root.length).replace(/\)$/, ''))
      .filter((spot) => SOURCE_SPOT.test(spot))
      .slice(0, MOST)
  },
} as const
