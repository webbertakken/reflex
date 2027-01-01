import { onceFor, type ProjectEvent } from '@reflex/counting'
import { BLANK as OF_EACH, JoinedWords, type EventNames } from '@reflex/messages'
import { capital } from './capital.ts'
import { withoutWhole } from './made-of.ts'
import { withProperNames } from './proper-names.ts'

const UNREADABLE = /^[\da-f]{16,}$/

/** Words of a path, which are no name yet. */
const SLUG = /^[a-z\d]+(-[a-z\d]+)+$/

const inWords = (word: string): string => withProperNames(word.replaceAll(/[-_]+/g, ' ').trim())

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

/** Of a part in which every page has a code of its own, such as a room. */
const ONE_OF_THEM = 'One of them'

const segmentsOf = (path: string): readonly string[] => decoded(path).split('/').filter(Boolean)

const wordsOf = (path: string): readonly string[] =>
  segmentsOf(path).filter((word) => !BLANK.test(word))

/** The best that the words of a path say, as in `Garmin to ssi helper` for `/tools/garmin-to-ssi-helper/`. */
const byPath = (kind: 'part' | 'page', path: string): string => {
  const [last, within] = wordsOf(path).toReversed()
  if (last === undefined) return 'Home'
  // Its part has the name already.
  if (kind === 'page' && within === undefined)
    return segmentsOf(path).length > 1 ? ONE_OF_THEM : OVERVIEW
  // Nobody knows a page by its number, and its first signs tell it from the next.
  if (UNREADABLE.test(last)) return `Number ${last.slice(0, 7)}`
  return capital(inWords(last) || last)
}

/** Whether a name only holds the path, as `Page · /quay/home` does, and so says no more than that. */
const isPathOf = (name: string, path: string | undefined): boolean =>
  path !== undefined && path.startsWith('/') && path.length > 1 && name.includes(path)

/** What people call a page of a site, or a part of it: docs/specs/006-counting/names.md, "A page". Each part of a page asks the same names. */
export const PageName = {
  /** Its makers name it by its event alone. A name for many pages is that of none. */
  by: onceFor(({ names }: EventNames): ((kind: 'part' | 'page', path: string) => string) => {
    const own = new Map(
      names.flatMap(({ events, name }) => {
        const [event, ...others] = events
        const isOfOne = event?.[0] === 'visit' && event[2] !== undefined && others.length === 0
        return isOfOne && !isPathOf(name, event[2]) ? [[JSON.stringify(event), name] as const] : []
      }),
    )
    return (kind, path) => own.get(JSON.stringify(['visit', kind, path])) ?? byPath(kind, path)
  }),

  /** The same where nothing around it says in which part it is, so that a page that has no name but there has that of its part. */
  alone: (names: EventNames): ((path: string) => string) => {
    const nameOf = PageName.by(names)
    return (path) => {
      const name = nameOf('page', path)
      return name === OVERVIEW || name === ONE_OF_THEM
        ? nameOf('part', `/${wordsOf(path)[0]}`)
        : name
    }
  },

  /** What a kind of event is called: as its makers call it alone, as the page whose path ends in it, such as that of a tool, or by its words. */
  ofKind: onceFor((all: EventNames): ((event: ProjectEvent) => string | undefined) => {
    const { names } = all
    const ofPage = PageName.alone(all)
    const titles = new Map(
      names.flatMap(({ events: [event, ...others], name }) => {
        const isOfOne = event?.[0] === 'visit' && event[1] === 'page' && others.length === 0
        return isOfOne && event[2] !== undefined && !isPathOf(name, event[2])
          ? [[wordsOf(event[2]).at(-1), name] as const]
          : []
      }),
    )
    const nameOf = new Map(
      names.flatMap(({ events, name }) =>
        events.length === 1 && !name.includes(OF_EACH) && !isPathOf(name, events[0]?.[2])
          ? [[JSON.stringify(events[0]), name] as const]
          : [],
      ),
    )
    const own = (event: ProjectEvent): string | undefined => {
      const name = nameOf.get(JSON.stringify(event))
      const whole = nameOf.get(JSON.stringify(event.slice(0, 2)))
      const said = name === undefined || whole === undefined ? name : withoutWhole(whole, name)
      return said?.replaceAll(' ', '') === event[2] ? undefined : said
    }
    return (event) => {
      const [, , kind] = event
      return kind === undefined
        ? undefined
        : (own(event) ??
            titles.get(kind) ??
            (kind.startsWith('/')
              ? ofPage(kind)
              : SLUG.test(kind)
                ? inWords(kind)
                : JoinedWords.apart(kind)))
    }
  }),

  /** Whether a page is all that its part is, as far as its words say. */
  isItself: (path: string): boolean => wordsOf(path).length < 2,

  /** Where in its part a page is, as in `home assistant, devices`, or null right below that. */
  within: (path: string): string | null =>
    wordsOf(path).slice(1, -1).map(inWords).join(', ') || null,
} as const
