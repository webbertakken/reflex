/** A place in the code that a row of a stack names. */
export type StackPlace = {
  readonly in: string | null
  /** The folder of the makers' code in which it lies, or null for one that is named otherwise. */
  readonly folder: string | null
  /** From that folder on. */
  readonly file: string
  readonly line: number
  /** Whether it is in the code of the makers. */
  readonly isOwn: boolean
}

const PLACE = /^\s*at (?:async )?(?:(.+?) \()?((?:[a-z]+:)?[^\s()]+?):(\d+)(?::\d+)?\)?\s*$/

const OF_OTHERS =
  /(?:^|\/)node_modules\/|^(?:node|bun|internal|native|workerd|cloudflare(?:-internal)?):|^internal\/|^[a-z]+:\/\//

const isAbsolute = (file: string): boolean => /^(?:\/|[a-z]:[\\/])/i.test(file)

/** What an address of a file has before its path. A path of Windows begins with its disk. */
const OF_A_FILE = /^file:\/\/(?:\/(?=[a-z]:))?/i

type Named = Pick<StackPlace, 'folder' | 'file'>

/** A path of Windows with the slashes that all others have. */
const inSlashes = (path: string): string =>
  /^[a-z]:/i.test(path) ? path.replaceAll('\\', '/') : path

/** A path from the folder that holds it, the innermost one, or as it is when none does. */
const namedFrom = (folders: readonly string[], path: string): Named => {
  const whole = inSlashes(path)
  const [folder] = folders
    .filter((one) => whole.startsWith(`${inSlashes(one)}/`))
    .toSorted((one, other) => other.length - one.length)
  if (folder === undefined) return { folder: null, file: path }

  return { folder, file: whole.slice(folder.length + 1) }
}

export const StackPlace = {
  namedFrom,

  /** Its file without the folders, its line and its function. */
  short: ({ in: within, file, line }: StackPlace): string => {
    const at = `${file.split('/').at(-1)}:${line}`
    return within === null ? at : `${at} in ${within}`
  },

  /**
   * Reads one row, or gives null when it names no place. Once the makers told the folders of their
   * code, what lies outside them is not theirs, and what lies in one is named from there.
   */
  read: (row: string, folders: readonly string[]): StackPlace | null => {
    const [, within, where, line] = PLACE.exec(row) ?? []
    if (where === undefined) return null

    const { folder, file } = namedFrom(folders, where.replace(OF_A_FILE, ''))
    const isOutside = folders.length > 0 && folder === null && isAbsolute(file)
    const isOwn = !isOutside && !OF_OTHERS.test(file)
    return { in: within ?? null, folder, file, line: Number(line), isOwn }
  },
} as const
