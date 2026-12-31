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
 * Every event of a list, which is also what a site shows to whoever asks what it counts. An empty type
 * among others stands for the action without one, which was told so before it had any, or is again.
 */
const all = (list: EventList): ProjectEvent[] =>
  Object.entries(list).flatMap(([category, actions]) =>
    Object.entries(actions).flatMap(([action, types]): ProjectEvent[] =>
      types.length === 0
        ? [[category, action]]
        : types.map((type) => (type === '' ? [category, action] : [category, action, type])),
    ),
  )

/** What the events name that a site tells by itself. */
export type OfVisit = 'part' | 'page'

export const ProjectEvent = {
  all,

  /** What a visit came to: a part of the site or a page of it. Null for any other event. */
  visited: ([category, action]: ProjectEvent): OfVisit | null =>
    category === 'visit' && (action === 'part' || action === 'page') ? action : null,

  /** Tells whether something is an event of this list, word for word; anything else is refused. */
  among: <List extends EventList>(list: List) => {
    const events = new Set(all(list).map((event) => JSON.stringify(event)))

    return (event: unknown): event is EventOf<List> => events.has(JSON.stringify(event))
  },
} as const
