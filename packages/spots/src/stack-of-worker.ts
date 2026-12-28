import { PackedSpot } from './packed-spot.ts'

/** Those that were called last explain the most. */
const MOST = 10

/** A Worker writes `at f (index.js:1:2)` at Cloudflare, and `file:///bundle/index.js:1:2` elsewhere. */
const OF_WORKER = /^\s+at (?:.*\()?(?:file:\/\/\/bundle\/)?([^\s()]+)\)?$/

/** Apart from that of a page, which would have to load this as well. */
export const StackOfWorker = {
  /** The spots in a stack that a Worker wrote. The first lines are the words of the error, and are never read. */
  spotsIn: (stack: string, words: string): readonly string[] =>
    (stack.startsWith(words) ? stack.slice(words.length) : stack)
      .split('\n')
      .flatMap((line) => OF_WORKER.exec(line)?.[1] ?? [])
      .filter((spot) => PackedSpot.read(spot) !== null)
      .slice(0, MOST),
} as const
