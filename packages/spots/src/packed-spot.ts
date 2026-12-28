/** A script by its path on the site, with a line and a column, each from 1 on. */
export type PackedSpot = { readonly file: string; readonly line: number; readonly column: number }

/** It has no room for a sentence. */
export const PACKED_SPOT =
  /^(?<file>(?!.*\.\.)[\w@~+-][\w@~+./-]{0,198}\.[cm]?js):(?<line>\d{1,9}):(?<column>\d{1,9})$/

export const PackedSpot = {
  /** Whether this can be the path of a script. */
  isFile: (path: string): boolean => PACKED_SPOT.test(`${path}:1:1`),

  /** Reads one such as `assets/main-BX3k.js:1:20480`, or gives null when it is none. */
  read: (text: string): PackedSpot | null => {
    const { file, line, column } = PACKED_SPOT.exec(text)?.groups ?? {}
    return file === undefined ? null : { file, line: Number(line), column: Number(column) }
  },
} as const
