import { Course } from '@reflex/counting'
import { BLANK, type EventNames } from '@reflex/messages'
import type { OneThere } from './happenings.ts'

/** Some events that are one thing to whoever reads of them, such as jobs that waited, whatever ran in each. */
export type Together = {
  readonly name: string
  readonly means: string | null
  /** Whether its makers time it: then it got done after all, only later. */
  readonly isLate: boolean
  readonly course: Course
  readonly first: OneThere
  readonly kinds: readonly OneThere[]
}

/** What stands between a name and its kind, as in `Jobs waited · Tests` and `Broken off: early`. */
const BETWEEN = /[\s·:,]+$/

const isKindOf = (name: string, whole: string): boolean =>
  whole !== '' &&
  name !== whole &&
  name.startsWith(whole) &&
  /^[\s·:,]/.test(name.slice(whole.length))

/** Those whose names begin alike are kinds of one thing, by the words that their makers gave all of them. */
export const kindsTogether = (
  { names }: Pick<EventNames, 'names'>,
  all: readonly OneThere[],
): readonly Together[] => {
  const late = new Set(names.flatMap(({ name, lasts }) => (lasts === undefined ? [] : [name])))
  const wholes = names.map(({ name, means, events }) => ({
    name: (name.includes(BLANK) ? name.slice(0, name.indexOf(BLANK)) : name).replace(BETWEEN, ''),
    // What is said of each kind has a blank for that, which nothing fills for all of them.
    means: means.includes(BLANK) ? null : means,
    of: new Set(events.map((event) => event.slice(0, 2).join('/'))),
  }))
  const wholeOf = ({ event, is }: OneThere) =>
    wholes
      .filter(({ name, of }) => of.has(event.slice(0, 2).join('/')) && isKindOf(is.name, name))
      .toSorted(
        (one, other) =>
          one.name.length - other.name.length ||
          Number(one.means === null) - Number(other.means === null),
      )[0]

  const keyed = all.map((one) => ({ one, whole: wholeOf(one) }))
  const keyOf = ({ one, whole }: (typeof keyed)[number]) => whole?.name ?? one.at
  const isFirst = new Map(keyed.toReversed().map((each) => [keyOf(each), each]))
  return [...isFirst.values()].toReversed().map((each): Together => {
    const kinds = keyed.filter((other) => keyOf(other) === keyOf(each)).map(({ one }) => one)
    const { name, means } = kinds.length === 1 ? each.one.is : { ...each.one.is, ...each.whole }
    return {
      name,
      means,
      isLate: late.has(name),
      course: Course.together(kinds.map(({ course }) => course)),
      first: each.one,
      kinds,
    }
  })
}
