import { ProjectEvent, type EventList } from '@reflex/counting'
import { clause, fields, listOf, Reader, shortText, type Reading } from '@reflex/reading'
import * as v from 'valibot'

const MOST_NAMES = 5000
const MOST_GROUPS = 500
const MOST_RANGES = 50
const A_SENTENCE = 'has to be 1 to 400 characters'

/** Stands in a name that is one for each type of its events. */
export const BLANK = '[type]'

/** What the makers of a project call its events: docs/specs/006-counting/names.md. */
export type EventNames = {
  readonly names: readonly NameOfEvents[]
  readonly groups: readonly GroupOfNames[]
  /** What was handed over before there were timings has none. */
  readonly timings?: readonly TimingOfEvents[]
  /** What the steps are called in which an error can come: nothing for those that say it themselves. */
  readonly steps?: readonly NameOfSteps[]
  /** Where somebody sees what changed between two versions: an address with `{from}` and `{to}` in their place. */
  readonly changesAt?: string
  /** Who answers those that report something, as in `Mona`. Nothing is what people call the project. */
  readonly answersBy?: string
}

/** One name for some steps, as in `a room where people play` for `/object/Room`. */
export type NameOfSteps = {
  readonly steps: readonly string[]
  readonly name: string
  /** What somebody cannot do when it goes wrong there, as in `could not open a room`. */
  readonly harm?: string
  /** That its errors come in no run that is counted, as in a job of a server. */
  readonly outsideRuns?: true
}

/** One name for some events, which are counted together under it. */
export type NameOfEvents = {
  /** An event that has types stands without one for all of them. */
  readonly events: readonly ProjectEvent[]
  readonly name: string
  readonly means: string
  /** What more of it is, or nothing when it is neither. */
  readonly more?: 'good' | 'bad'
  /** The timing that tells how long each of them lasted. */
  readonly lasts?: string
  /** What became of them: the name that counts those that ended well after all, and what these did. */
  readonly became?: {
    readonly name: string
    readonly says: string
    /** What the others did, as in `stood still until somebody wrote to them`. */
    readonly others?: string
  }
  /** The names that count how each of them ended, so that nobody has to guess what became of the rest. */
  readonly ends?: readonly string[]
}

export type GroupOfNames = {
  readonly name: string
  readonly means: string
  readonly holds: readonly string[]
  /** Those that its number counts, or nothing when that is all of them. */
  readonly total?: readonly string[]
  /** Whether each of its names follows on the one before it. */
  readonly inOrder?: boolean
  /** What its number counts, for one and for more of them, as in `ticket` and `tickets`. */
  readonly called?: readonly [one: string, more: string]
}

/** Events that say how long one thing took, each of them under a range. */
export type TimingOfEvents = {
  readonly name: string
  readonly means: string
  /** Nothing for a number of another kind. */
  readonly unit?: 'ms'
  /** The shortest first. Only the last one may hold whatever is more than its bound. */
  readonly ranges: readonly {
    readonly events: readonly ProjectEvent[]
    readonly upTo?: number
  }[]
  /** Up to where it is good, and from where on it is poor. */
  readonly good?: number
  readonly poor?: number
}

const isWord = (sent: unknown): boolean =>
  typeof sent === 'string' && sent.length > 0 && sent.length <= 200

const isEvent = (sent: unknown): sent is ProjectEvent =>
  Array.isArray(sent) && (sent.length === 2 || sent.length === 3) && sent.every(isWord)

const sentence = v.pipe(
  v.string(A_SENTENCE),
  v.minLength(1, A_SENTENCE),
  v.maxLength(400, A_SENTENCE),
)

const some = <const Item extends v.GenericSchema>(item: Item, most: number) =>
  v.pipe(listOf(item, most), v.minLength(1, 'has to hold something'))

const isWordsOfEvent = v.custom<ProjectEvent>(isEvent, 'has to be two or three words')

const NO_BOUND = 'has to be a number above 0'
const bound = v.pipe(v.number(NO_BOUND), v.finite(NO_BOUND), v.gtValue(0, NO_BOUND))

const NO_CHANGES =
  'has to be an https address with {from} and {to} in it, for two versions, of at most 400 characters'

const addressOfChanges = v.pipe(
  v.string(NO_CHANGES),
  v.maxLength(400, NO_CHANGES),
  v.regex(/^https:\/\/[^\s{}/]+\/(?=\S*\{from\})(?=\S*\{to\})\S+$/, NO_CHANGES),
)

const read = Reader.ofJson(
  fields({
    names: listOf(
      fields({
        events: some(isWordsOfEvent, MOST_NAMES),
        name: shortText,
        means: sentence,
        more: v.exactOptional(v.picklist(['good', 'bad'], 'has to be good or bad')),
        lasts: v.exactOptional(shortText),
        became: v.exactOptional(
          fields({ name: shortText, says: clause, others: v.exactOptional(clause) }),
        ),
        ends: v.exactOptional(some(shortText, MOST_NAMES)),
      }),
      MOST_NAMES,
    ),
    groups: v.optional(
      listOf(
        fields({
          name: shortText,
          means: sentence,
          holds: some(shortText, MOST_NAMES),
          total: v.exactOptional(some(shortText, MOST_NAMES)),
          inOrder: v.exactOptional(v.boolean('has to be true or false')),
          called: v.exactOptional(
            v.strictTuple([shortText, shortText], 'has to be two words, for one and for more'),
          ),
        }),
        MOST_GROUPS,
      ),
      [],
    ),
    timings: v.exactOptional(
      listOf(
        fields({
          name: shortText,
          means: sentence,
          unit: v.exactOptional(v.picklist(['ms'], 'has to be ms')),
          ranges: some(
            fields({ events: some(isWordsOfEvent, MOST_NAMES), upTo: v.exactOptional(bound) }),
            MOST_RANGES,
          ),
          good: v.exactOptional(bound),
          poor: v.exactOptional(bound),
        }),
        MOST_GROUPS,
      ),
    ),
    steps: v.exactOptional(
      listOf(
        fields({
          steps: some(shortText, MOST_NAMES),
          name: shortText,
          harm: v.exactOptional(clause),
          outsideRuns: v.exactOptional(v.literal(true, 'has to be true')),
        }),
        MOST_NAMES,
      ),
    ),
    changesAt: v.exactOptional(addressOfChanges),
    answersBy: v.exactOptional(shortText),
  }),
  () => true,
)

/** The first that came before in the same list. */
const twice = (words: readonly string[]): string | undefined => {
  const before = new Set<string>()
  return words.find((word) => {
    const isThere = before.has(word)
    before.add(word)
    return isThere
  })
}

const isAmong = (words: readonly string[]) => {
  const all = new Set(words)
  return (word: string): boolean => all.has(word)
}

const pairOf = ([category, action]: ProjectEvent): string => JSON.stringify([category, action])

/** Why a name says nothing of the events on this list, or null when it does. */
const wrongWith = (list: EventList) => {
  const isKnown = ProjectEvent.among(list)
  const withTypes = new Set(
    ProjectEvent.all(list)
      .filter(({ length }) => length === 3)
      .map(pairOf),
  )
  const hasTypes = (event: ProjectEvent): boolean => withTypes.has(pairOf(event))

  return ({ events, name, means }: NameOfEvents): string | null => {
    const unknown = events.find((one) => !isKnown(one) && (one.length === 3 || !hasTypes(one)))
    if (unknown) return `${unknown.join(', ')} is no event of the vocabulary`

    const isForEach = name.includes(BLANK)
    if (!isForEach) return means.includes(BLANK) ? `its name has no ${BLANK}, as means has` : null
    const single = events.find((one) => !hasTypes(one))
    return single ? `${single.join(', ')} has no type for ${BLANK}` : null
  }
}

/** Why a group holds what it cannot, or null when it is right. */
const wrongIn = (isName: (word: string) => boolean, { holds, total = [] }: GroupOfNames) => {
  const gone = holds.find((name) => !isName(name))
  if (gone !== undefined) return `there is no name ${gone}`

  const isHeld = isAmong(holds)
  const outside = total.find((name) => !isHeld(name))
  return outside === undefined ? null : `its total has ${outside}, which it does not hold`
}

/** Why nobody can tell from these ranges how long something took, or null when anybody can. */
const wrongAt = (list: EventList) => {
  const isKnown = ProjectEvent.among(list)

  return ({ ranges, good, poor }: TimingOfEvents): string | null => {
    const events = ranges.flatMap((range) => range.events)
    const unknown = events.find((one) => !isKnown(one))
    if (unknown) return `${unknown.join(', ')} is no event of the vocabulary`
    const again = twice(events.map((one) => one.join(', ')))
    if (again !== undefined) return `${again} is in two of its ranges`

    const ends = ranges.map(({ upTo }) => upTo ?? Infinity)
    const isGrowing = ends.every((end, nth) => nth === 0 || end > Number(ends[nth - 1]))
    if (!isGrowing) return 'its ranges have to grow, and only the last may have no upTo'
    return Number(good) > Number(poor) ? 'it is poor before it is no longer good' : null
  }
}

/** Why a name says nothing of these steps, or null when it does. */
const wrongOf = (known: readonly string[], all: readonly NameOfSteps[]) => {
  const isStep = isAmong(known)
  const again = twice(all.flatMap(({ steps }) => steps))

  return ({ steps }: NameOfSteps): string | null => {
    const unknown = steps.find((step) => !isStep(step))
    if (unknown !== undefined) return `${unknown} is no step of the vocabulary`
    return again !== undefined && steps.includes(again) ? `${again} has two names` : null
  }
}

const firstWrong = <One>(
  where: string,
  all: readonly One[],
  wrong: (one: One) => string | null,
): string | null => {
  for (const [nth, one] of all.entries()) {
    const why = wrong(one)
    if (why !== null) return `${where}.${nth}: ${why}`
  }
  return null
}

export const EventNames = {
  /** Reads what the makers call these events and steps. They wrote it, so any part may be named. */
  read: (text: string, list: EventList, known: readonly string[] = []): Reading<EventNames> => {
    const reading = read(text)
    if ('refused' in reading) return reading

    const { names, groups, timings = [], steps = [] } = reading.read
    const called = names.map(({ name }) => name)
    // A group and a timing each have a page by their name.
    const again = twice(called) ?? twice([...groups, ...timings].map(({ name }) => name))
    if (again !== undefined) return { refused: `two are called ${again}` }

    const isName = isAmong(called)
    const isTiming = isAmong(timings.map(({ name }) => name))
    const refused =
      firstWrong('names', names, wrongWith(list)) ??
      firstWrong('names', names, ({ lasts }) =>
        lasts === undefined || isTiming(lasts) ? null : `there is no timing ${lasts}`,
      ) ??
      firstWrong('names', names, ({ became }) =>
        became === undefined || isName(became.name) ? null : `there is no name ${became.name}`,
      ) ??
      firstWrong('names', names, ({ ends = [] }) => {
        const unknown = ends.find((one) => !isName(one))
        return unknown === undefined ? null : `there is no name ${unknown}`
      }) ??
      firstWrong('groups', groups, (group) => wrongIn(isName, group)) ??
      firstWrong('timings', timings, wrongAt(list)) ??
      firstWrong('steps', steps, wrongOf(known, steps))
    return refused === null ? reading : { refused }
  },

  /** The events on a list for which no name stands, neither alone nor with others, and that are no range of a timing. */
  without: ({ names, timings = [] }: EventNames, list: EventList): readonly ProjectEvent[] => {
    const named = new Set(
      [...names, ...timings.flatMap(({ ranges }) => ranges)]
        .flatMap(({ events }) => events)
        .map((one) => JSON.stringify(one)),
    )
    return ProjectEvent.all(list).filter(
      (event) => !named.has(JSON.stringify(event)) && !named.has(pairOf(event)),
    )
  },
} as const
