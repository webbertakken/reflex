/** All that a product may tell: its categories, the actions of each, and the types of those. */
export type EventList = {
  readonly [category: string]: { readonly [action: string]: readonly string[] }
}

/** Something that happened: a category, an action and a type, for an action that has types. */
export type ProductEvent = readonly [category: string, action: string, type?: string]

/** The events of one list, so that a word that is not on it fails before it runs. */
export type EventOf<List extends EventList> = {
  [Category in keyof List & string]: {
    [Action in keyof List[Category] & string]: List[Category][Action] extends readonly []
      ? readonly [Category, Action]
      : readonly [Category, Action, List[Category][Action][number]]
  }[keyof List[Category] & string]
}[keyof List & string]

/** Every event of a list, which is also what a site shows to whoever asks what it counts. */
const all = (list: EventList): ProductEvent[] =>
  Object.entries(list).flatMap(([category, actions]) =>
    Object.entries(actions).flatMap(([action, types]): ProductEvent[] =>
      types.length === 0 ? [[category, action]] : types.map((type) => [category, action, type]),
    ),
  )

export const ProductEvent = {
  all,

  /** Tells whether something is an event of this list, word for word; anything else is refused. */
  among: <List extends EventList>(list: List) => {
    const events = new Set(all(list).map((event) => JSON.stringify(event)))

    return (event: unknown): event is EventOf<List> => events.has(JSON.stringify(event))
  },
} as const
