import type { ProjectEvent } from '@reflex/counting'
import { BLANK, type EventNames, type GroupOfNames, type NameOfEvents } from './event-names.ts'
import { JoinedWords } from './joined-words.ts'

/** Whether more of something is good, or null when nobody says so. */
type More = 'good' | 'bad' | null

/** What an event is called by itself. */
export type CalledEvent = {
  readonly name: string
  /** What happened, or null when nobody says more than its words do. */
  readonly means: string | null
  readonly more: More
}

/** Some events that are counted together under one name. */
export type CalledTogether = {
  readonly name: string
  readonly more: More
  readonly events: readonly ProjectEvent[]
}

/** What became of something that went wrong: which events are those that ended well after all, and what these did. */
export type CameAfter = {
  readonly isIt: (event: ProjectEvent) => boolean
  readonly says: string
  /** What the others did, or null where nobody says so. */
  readonly others: string | null
}

export type CalledGroup = {
  readonly name: string
  readonly means: string | null
  readonly holds: readonly CalledTogether[]
  /** The events that its number counts, each of them once. */
  readonly total: readonly ProjectEvent[]
  /** The names that its number counts, or null when that is all of them. */
  readonly counts: readonly string[] | null
  /** Whether each of its names follows on the one before it. */
  readonly inOrder: boolean
  /** Whether it is of what visits saw, for which there is a better way to be told than a group has. */
  readonly isSeen: boolean
  /** What its number counts, for one and for more, or null when its makers did not say. */
  readonly called: NonNullable<GroupOfNames['called']> | null
}

/** An event itself, and what stands for all of its types: a name may have either. */
const keysOf = (event: ProjectEvent): readonly string[] => [
  ...new Set([JSON.stringify(event), JSON.stringify(event.slice(0, 2))]),
]

/** Finds these by any key that they have. */
const byKey = <One>(
  all: readonly One[],
  keys: (one: One) => readonly string[],
): ((key: string) => readonly One[]) => {
  const found = Map.groupBy(
    all.flatMap((one) => keys(one).map((key) => ({ key, one }))),
    ({ key }) => key,
  )
  return (key) => (found.get(key) ?? []).map(({ one }) => one)
}

const isForEach = ({ name }: NameOfEvents): boolean => name.includes(BLANK)

const filled = (text: string, [, , type = '']: ProjectEvent): string =>
  text.replaceAll(BLANK, JoinedWords.apart(type))

/** What all of them say, or null when they do not agree. */
const agreed = (names: readonly NameOfEvents[]): More => {
  const said = new Set(names.flatMap(({ more }) => more ?? []))
  const [only] = said
  return said.size === 1 && only !== undefined ? only : null
}

const inGroup = (
  name: string,
  means: string | null,
  holds: readonly CalledTogether[],
): CalledGroup => ({
  name,
  means,
  holds,
  total: [...new Set(holds.flatMap(({ events }) => events))],
  counts: null,
  inOrder: false,
  called: null,
  isSeen: false,
})

/** What a visit saw has two groups of its own, for a page and the part that it is in are one thing told twice. */
const SEEN = [
  ['page', 'Pages opened', 'Which pages did people open?'],
  ['part', 'Parts of the site', 'Which parts of the site did they see?'],
] as const

const kindSeen = ([category, action, type]: ProjectEvent): string | null =>
  category === 'visit' && type !== undefined && SEEN.some(([kind]) => kind === action)
    ? action
    : null

/** What of these stands under a name, and one for each type under a name with a blank. */
const together = (
  its: NameOfEvents,
  eventsOf: (key: string) => readonly ProjectEvent[],
): CalledTogether[] => {
  const events = [...new Set(its.events.flatMap((one) => eventsOf(JSON.stringify(one))))]
  const more = its.more ?? null
  if (isForEach(its)) {
    return events.map((one) => ({ name: filled(its.name, one), more, events: [one] }))
  }
  return events.length === 0 ? [] : [{ name: its.name, more, events }]
}

/** What the events of a project are called: docs/specs/006-counting/names.md. */
export const Called = {
  /** What more of a number is that is made of all of these, or null unless each of them is the same. */
  moreOfAll: (all: readonly More[]): More => {
    const [first = null] = all
    return all.every((more) => more === first) ? first : null
  },

  by: ({ names, groups, timings = [] }: EventNames) => {
    const ofTimings = new Set(
      timings.flatMap(({ ranges }) =>
        ranges.flatMap(({ events }) => events.map((one) => JSON.stringify(one))),
      ),
    )
    const isOfTiming = (one: ProjectEvent): boolean => ofTimings.has(JSON.stringify(one))

    const namesOf = byKey(names, ({ events }) => events.map((one) => JSON.stringify(one)))
    const nameCalled = byKey(names, ({ name }) => [name])

    const event = (one: ProjectEvent): CalledEvent => {
      const its = keysOf(one).flatMap((key) => namesOf(key))
      const own =
        namesOf(JSON.stringify(one)).find(({ events }) => events.length === 1) ??
        its.find(isForEach)

      return {
        name: own ? filled(own.name, one) : one.join(' '),
        means: own ? filled(own.means, one) : null,
        more: own?.more ?? agreed(its),
      }
    }

    const alone = (events: readonly ProjectEvent[]): CalledTogether[] =>
      events.map((one) => {
        const { name, more } = event(one)
        return { name, more, events: [one] }
      })

    const seenAmong = (events: readonly ProjectEvent[]): readonly CalledGroup[] =>
      SEEN.flatMap(([kind, name, means]) => {
        const its = events.filter((one) => kindSeen(one) === kind)
        return its.length === 0 ? [] : [{ ...inGroup(name, means, alone(its)), isSeen: true }]
      })

    /** Null where its makers do not say what becomes of it. */
    const after = (name: string): CameAfter | null => {
      const [became] = nameCalled(name).flatMap((one) => one.became ?? [])
      if (became === undefined) return null
      const keys = new Set(
        nameCalled(became.name).flatMap(({ events }) => events.map((it) => JSON.stringify(it))),
      )
      return {
        isIt: (one) => keysOf(one).some((key) => keys.has(key)),
        says: became.says,
        others: became.others ?? null,
      }
    }

    /** What counts how those of a name ended, or none where its makers do not say so. */
    const endsOf = (
      name: string,
      all: readonly ProjectEvent[],
    ): readonly { readonly name: string; readonly events: readonly ProjectEvent[] }[] => {
      const eventsOf = byKey(all, keysOf)
      return nameCalled(name)
        .flatMap(({ ends = [] }) => ends)
        .flatMap((one) => nameCalled(one))
        .flatMap((one) => together(one, eventsOf))
    }

    return {
      event,

      after,

      endsOf,

      /** Whether it says how long something took, and nothing by itself. */
      isOfTiming,

      /** Whether its makers say how long it lasts: then it got done after all, only later. */
      isLate: (one: ProjectEvent): boolean =>
        keysOf(one).some((key) => namesOf(key).some(({ lasts }) => lasts !== undefined)),

      /** The groups that the makers named, whether or not an event came of them, and what is in none. */
      groups: (all: readonly ProjectEvent[]): readonly CalledGroup[] => {
        if (groups.length === 0) {
          const told = all.filter((one) => !isOfTiming(one))
          const others = told.filter((one) => kindSeen(one) === null)
          return [
            ...seenAmong(told),
            ...Array.from(
              Map.groupBy(others, ([category]) => category),
              ([category, events]) => inGroup(category, null, alone(events)),
            ),
          ]
        }

        const eventsOf = byKey(all, keysOf)
        const heldBy = (called: readonly string[]) =>
          called.flatMap((one) => nameCalled(one)).flatMap((one) => together(one, eventsOf))
        /** A step that nobody came to is still one. */
        const stepsOf = (called: readonly string[]): readonly CalledTogether[] =>
          called
            .flatMap((one) => nameCalled(one))
            .flatMap((one) => {
              const [its] = together(one, eventsOf)
              return its ?? { name: one.name, more: one.more ?? null, events: [] }
            })
        const made = groups.map(
          ({ name, means, holds, total, inOrder = false, called: words = null }) => {
            const group = {
              ...inGroup(name, means, inOrder ? stepsOf(holds) : heldBy(holds)),
              inOrder,
              called: words,
            }
            return total === undefined
              ? group
              : { ...group, total: inGroup(name, means, heldBy(total)).total, counts: total }
          },
        )
        const held = new Set(made.flatMap(({ holds }) => holds.flatMap(({ events }) => events)))
        const left = all.filter((one) => !held.has(one) && !isOfTiming(one))

        const others = left.filter((one) => kindSeen(one) === null)
        return [
          ...made,
          ...seenAmong(left),
          ...(others.length === 0 ? [] : [inGroup('Everything else', null, alone(others))]),
        ]
      },
    }
  },
} as const
