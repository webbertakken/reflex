import { onceFor } from './once-for.ts'
import { ProjectEvent, type EventList } from './project-event.ts'

/** Things that are found by an event. */
export type ByEvent<One> = {
  /** What stands by this very event. */
  readonly at: (event: ProjectEvent) => readonly One[]
  /** The same, but an action without a type stands for each of its types as well. */
  readonly within: (event: ProjectEvent) => readonly One[]
}

/** What stands by the events of one action, and the type of each, which an action without any has not. */
type OfAction<One> = {
  readonly all: readonly One[]
  readonly types: readonly (string | undefined)[]
}

/** What is there by this key, which is put there when nothing is. */
const at = <Key, Value>(all: Map<Key, Value>, key: Key, first: () => Value): Value => {
  const there = all.get(key)
  if (there !== undefined) return there
  const begun = first()
  all.set(key, begun)
  return begun
}

/** The types of an action are told apart once somebody asks for one of them: of most nobody does. */
const found = <One>(
  ofAction: (category: string, action: string) => OfAction<One> | undefined,
): ByEvent<One> => {
  const byType = onceFor(({ all, types }: OfAction<One>) =>
    Map.groupBy(all, (_, nth) => types[nth]),
  )
  const exactly = ([category, action, type]: ProjectEvent): readonly One[] => {
    const those = ofAction(category, action)
    return (those && byType(those).get(type)) ?? []
  }
  return {
    at: exactly,
    within: (event) =>
      event[2] === undefined ? (ofAction(event[0], event[1])?.all ?? []) : exactly(event),
  }
}

/**
 * Whatever stands by its events, found by one of them. A project may have twenty thousand, so it goes
 * from word to word, and writes no event out as the key of a map.
 */
export const ByEvent = {
  of: <One>(
    those: readonly One[],
    eventsOf: (one: One) => readonly ProjectEvent[],
  ): ByEvent<One> => {
    type Gathered = { readonly all: One[]; readonly types: (string | undefined)[] }
    const actions = new Map<string, Map<string, Gathered>>()
    for (const one of those) {
      for (const [category, action, type] of eventsOf(one)) {
        const { all, types } = at(
          at(actions, category, () => new Map<string, Gathered>()),
          action,
          () => ({ all: [], types: [] }),
        )
        all.push(one)
        types.push(type)
      }
    }
    return found((category, action) => actions.get(category)?.get(action))
  },

  /** The events of a list, of which it goes through no more than the actions that somebody asks for. */
  in: (list: EventList): ByEvent<ProjectEvent> => {
    const asked = new Map<string, Map<string, OfAction<ProjectEvent>>>()
    return found((category, action) =>
      at(
        at(asked, category, () => new Map<string, OfAction<ProjectEvent>>()),
        action,
        () => {
          const all = ProjectEvent.ofAction(list, category, action)
          return { all, types: all.map(([, , type]) => type) }
        },
      ),
    )
  },
} as const
