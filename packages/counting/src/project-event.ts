/** All that a project may tell: its categories, the actions of each, and the types of those. */
export type EventList = {
  readonly [category: string]: { readonly [action: string]: readonly string[] }
}

/** Something that happened: a category, an action and a type, for an action that has types. */
export type ProjectEvent = readonly [category: string, action: string, type?: string]

/**
 * The words of one action. Where its types are no more than `string` nobody can tell whether it has
 * any, as in a program that carries only the type of its vocabulary, so there both are right.
 */
type WordsOf<Category, Action, Types extends readonly string[]> = Types extends readonly []
  ? [Category, Action]
  : string extends Types[number]
    ? [Category, Action, type?: string]
    : [Category, Action, Types[number]]

/**
 * The events of one list, so that a word that is not on it fails before it runs. They are not
 * `readonly`, or `Parameters` finds none in a function that takes one word by word.
 */
export type EventOf<List extends EventList> = {
  [Category in keyof List & string]: {
    [Action in keyof List[Category] & string]: WordsOf<Category, Action, List[Category][Action]>
  }[keyof List[Category] & string]
}[keyof List & string]

/**
 * The events of one action. An empty type among others stands for the action without one, which was
 * told so before it had any, or is again.
 */
const ofTypes = (category: string, action: string, types: readonly string[]): ProjectEvent[] =>
  types.length === 0
    ? [[category, action]]
    : types.map((type) => (type === '' ? [category, action] : [category, action, type]))

/** Every event of a list, which is also what a site shows to whoever asks what it counts. */
const all = (list: EventList): ProjectEvent[] =>
  Object.entries(list).flatMap(([category, actions]) =>
    Object.entries(actions).flatMap(([action, types]) => ofTypes(category, action, types)),
  )

const isList = (sent: unknown): sent is readonly unknown[] => Array.isArray(sent)

/** What stands in a list by this word, and nothing by a word that every object knows. */
const under = <Listed>(list: Readonly<Record<string, Listed>>, word: unknown): Listed | undefined =>
  typeof word === 'string' && Object.hasOwn(list, word) ? list[word] : undefined

/** What the events name that a site tells by itself. */
export type OfVisit = 'part' | 'page'

export const ProjectEvent = {
  all,

  /** The events of one action of a list, and none of an action that is not on it. */
  ofAction: (list: EventList, category: string, action: string): readonly ProjectEvent[] => {
    const actions = under<EventList[string]>(list, category)
    const types = actions && under(actions, action)
    return types === undefined ? [] : ofTypes(category, action, types)
  },

  /** What a visit came to: a part of the site or a page of it. Null for any other event. */
  visited: ([category, action]: ProjectEvent): OfVisit | null =>
    category === 'visit' && (action === 'part' || action === 'page') ? action : null,

  /** Tells whether something is an event of this list, word for word; anything else is refused. */
  among:
    <List extends EventList>(list: List) =>
    (event: unknown): event is EventOf<List> => {
      if (!isList(event)) return false
      const [category, action, type, ...more] = event
      const actions = under<EventList[string]>(list, category)
      const types = actions && under(actions, action)
      if (types === undefined || more.length > 0) return false
      if (event.length < 3) return types.length === 0 || types.includes('')
      return typeof type === 'string' && type !== '' && types.includes(type)
    },
} as const
