import { Count } from './count.ts'

/** So many are named in a line. */
const MOST = 3

/** What a folded part holds, as in `Turns 2,114, Sessions 599, Pages 82 and 5 more.` */
export const inALine = (each: readonly string[]): string => {
  const more = each.length - MOST
  return `${each.slice(0, MOST).join(', ')}${more > 0 ? ` and ${Count.inDigits(more)} more` : ''}.`
}

/** As in `the gate, the crane and the lamp`. */
export const listed = (some: readonly string[]): string =>
  some.length < 2 ? some.join('') : `${some.slice(0, -1).join(', ')} and ${some.at(-1)}`
