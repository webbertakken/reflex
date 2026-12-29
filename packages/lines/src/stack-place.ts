/** A place in the code that a row of a stack names. */
export type StackPlace = {
  readonly in: string | null
  readonly file: string
  readonly line: number
  /** Whether it is in the code of the makers. */
  readonly isOwn: boolean
}

const PLACE = /^\s*at (?:async )?(?:(.+?) \()?((?:[a-z]+:)?[^\s()]+?):(\d+)(?::\d+)?\)?\s*$/

const OF_OTHERS = /(?:^|\/)node_modules\/|^(?:node|bun|internal|native):|^internal\/|^[a-z]+:\/\//

const isAbsolute = (file: string): boolean => /^(?:\/|[a-z]:[\\/])/i.test(file)

/** A path from the folder of the code, once that was told. */
const namedFrom = (folder: string | null, path: string): string =>
  folder !== null && path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : path

export const StackPlace = {
  namedFrom,

  /** Its file without the folders, its line and its function. */
  short: ({ in: within, file, line }: StackPlace): string => {
    const at = `${file.split('/').at(-1)}:${line}`
    return within === null ? at : `${at} in ${within}`
  },

  /**
   * Reads one row, or gives null when it names no place. Once the makers told the folder of their
   * code, what lies outside it is not theirs, and what lies in it is named from there.
   */
  read: (row: string, folder: string | null): StackPlace | null => {
    const [, within, path, line] = PLACE.exec(row) ?? []
    if (path === undefined) return null

    const file = namedFrom(folder, path)
    const isOutside = folder !== null && file === path && isAbsolute(path)
    const isOwn = !isOutside && !OF_OTHERS.test(file)
    return { in: within ?? null, file, line: Number(line), isOwn }
  },
} as const
