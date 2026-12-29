import { PACKED_SPOT } from './packed-spot.ts'

/** Those that were called last explain the most. */
const MOST = 10

/** What follows the folder in a line: a script, a line and a column. */
const AFTER_FOLDER = /^(?<script>\S*?)(?<at>:\d+:\d+)\)?$/

/** What a script is asked for with, which is not a part of its path. */
const QUESTION = /[?#].*/

/** Chrome writes `at f (address)`, and Firefox and Safari write `f@address`. */
const IS_CALL = /^\s+at |^[^\s(]*@/

export const Stack = {
  /**
   * The spots in a stack that a browser wrote, in the scripts of the site: those below one of these
   * addresses, of which each ends in a `/`. The first that fits counts. Nothing else of it is told,
   * for the first lines are the words of the error. A site may say under which path it hands over
   * the source map of a script that has another address.
   */
  spotsIn: (
    stack: string,
    words: string,
    folders: readonly string[],
    fileOf: (address: string) => string | null = () => null,
  ): readonly string[] =>
    (stack.startsWith(words) ? stack.slice(words.length) : stack)
      .split('\n')
      .filter((line) => IS_CALL.test(line))
      .flatMap((line) => {
        const folder = folders.find((one) => line.includes(one))
        if (folder === undefined) return []

        const after = line.slice(line.lastIndexOf(folder) + folder.length)
        const { script = '', at } = AFTER_FOLDER.exec(after)?.groups ?? {}
        const spot = `${fileOf(folder + script) ?? script.replace(QUESTION, '')}${at}`
        return PACKED_SPOT.test(spot) ? [spot] : []
      })
      .slice(0, MOST),
} as const
