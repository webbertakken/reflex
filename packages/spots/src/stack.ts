import { PackedSpot } from './packed-spot.ts'

/** Those that were called last explain the most. */
const MOST = 10

/** What follows the folder in a line: a path, perhaps a question, a line and a column. */
const AFTER_FOLDER = /^(?<path>[^?#\s]*?)(?:[?#]\S*?)?(?<at>:\d+:\d+)\)?$/

/** Chrome writes `at f (address)`, and Firefox and Safari write `f@address`. */
const IS_CALL = /^\s+at |^[^\s(]*@/

export const Stack = {
  /**
   * The spots in a stack that a browser wrote, in the scripts of the site: those below one of these
   * addresses, of which each ends in a `/`. The first that fits counts. Nothing else of it is told,
   * for the first lines are the words of the error.
   */
  spotsIn: (stack: string, words: string, folders: readonly string[]): readonly string[] =>
    (stack.startsWith(words) ? stack.slice(words.length) : stack)
      .split('\n')
      .filter((line) => IS_CALL.test(line))
      .flatMap((line) => {
        const folder = folders.find((one) => line.includes(one))
        if (folder === undefined) return []

        const after = line.slice(line.lastIndexOf(folder) + folder.length)
        const { path, at } = AFTER_FOLDER.exec(after)?.groups ?? {}
        const spot = `${path}${at}`
        return PackedSpot.read(spot) === null ? [] : [spot]
      })
      .slice(0, MOST),
} as const
