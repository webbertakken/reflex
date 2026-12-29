import type { EventNames } from '@reflex/messages'
import { capital } from './handover.ts'

const UNREADABLE = /^[\da-f]{16,}$/

const inWords = (word: string): string => word.replaceAll(/[-_]+/g, ' ').trim()

const decoded = (path: string): string => {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

/** What stands for a word that differs from one page to the next, as in `/room/[code]`. */
const BLANK = /^\[.*\]$/

/** The first page of a part. */
const OVERVIEW = 'Overview'

const segmentsOf = (path: string): readonly string[] => decoded(path).split('/').filter(Boolean)

const wordsOf = (path: string): readonly string[] =>
  segmentsOf(path).filter((word) => !BLANK.test(word))

/** The best that the words of a path say, as in `Garmin to ssi helper` for `/tools/garmin-to-ssi-helper/`. */
const byPath = (kind: 'part' | 'page', path: string): string => {
  const [last, within] = wordsOf(path).toReversed()
  if (last === undefined) return 'Home'
  // Its part has the name already.
  if (kind === 'page' && within === undefined)
    return segmentsOf(path).length > 1 ? 'One of them' : OVERVIEW
  // Nobody knows a page by its number, and its first signs tell it from the next.
  if (UNREADABLE.test(last)) return `Number ${last.slice(0, 7)}`
  return capital(inWords(last) || last)
}

/** What people call a page of a site, or a part of it: docs/specs/006-counting/names.md, "A page". */
export const PageName = {
  /** Its makers name it by its event alone. A name for many pages is that of none. */
  by: ({ names }: EventNames): ((kind: 'part' | 'page', path: string) => string) => {
    const own = new Map(
      names.flatMap(({ events, name }) => {
        const [event, ...others] = events
        const isOfOne = event?.[0] === 'visit' && event[2] !== undefined && others.length === 0
        return isOfOne ? [[JSON.stringify(event), name] as const] : []
      }),
    )
    return (kind, path) => own.get(JSON.stringify(['visit', kind, path])) ?? byPath(kind, path)
  },

  /** Whether a page is all that its part is, as far as its words say. */
  isItself: (path: string): boolean => wordsOf(path).length < 2,

  /** Where in its part a page is, as in `home assistant, devices`, or null right below that. */
  within: (path: string): string | null =>
    wordsOf(path).slice(1, -1).map(inWords).join(', ') || null,
} as const
