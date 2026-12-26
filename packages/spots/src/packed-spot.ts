/** A script by its path on the site, with a line and a column, each from 1 on. */
export type PackedSpot = { readonly file: string; readonly line: number; readonly column: number }

const FILE = String.raw`(?!.*\.\.)[\w@~+-][\w@~+./-]{0,198}\.[cm]?js`
const SPOT = new RegExp(String.raw`^(?<file>${FILE}):(?<line>\d{1,9}):(?<column>\d{1,9})$`)
const IS_FILE = new RegExp(`^${FILE}$`)

export const PackedSpot = {
  /** Whether this can be the path of a script. It has no room for a sentence. */
  isFile: (path: string): boolean => IS_FILE.test(path),

  /** Reads one such as `assets/main-BX3k.js:1:20480`, or gives null when it is none. */
  read: (text: string): PackedSpot | null => {
    const { file, line, column } = SPOT.exec(text)?.groups ?? {}
    return file === undefined ? null : { file, line: Number(line), column: Number(column) }
  },
} as const
