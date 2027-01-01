import type { ProjectEvent } from './project-event.ts'

type OfAction<One> = {
  readonly all: One[]
  /** By the type of an event, which an action without any has not. */
  readonly each: Map<string | undefined, One[]>
}

/** What is there by this key, which is put there when nothing is. */
const at = <Key, Value>(all: Map<Key, Value>, key: Key, first: () => Value): Value => {
  const there = all.get(key)
  if (there !== undefined) return there
  const begun = first()
  all.set(key, begun)
  return begun
}

/**
 * Whatever stands by its events, found by one of them. A project may have twenty thousand, so it goes
 * from word to word, and writes no event out as the key of a map.
 */
export const ByEvent = {
  of: <One>(those: readonly One[], eventsOf: (one: One) => readonly ProjectEvent[]) => {
    const actions = new Map<string, Map<string, OfAction<One>>>()
    for (const one of those) {
      for (const [category, action, type] of eventsOf(one)) {
        const { all, each } = at(
          at(actions, category, () => new Map<string, OfAction<One>>()),
          action,
          () => ({ all: [], each: new Map() }),
        )
        all.push(one)
        at(each, type, () => []).push(one)
      }
    }

    const exactly = ([category, action, type]: ProjectEvent): readonly One[] =>
      actions.get(category)?.get(action)?.each.get(type) ?? []

    return {
      /** What stands by this very event. */
      at: exactly,

      /** The same, but an action without a type stands for each of its types as well. */
      within: (event: ProjectEvent): readonly One[] =>
        event[2] === undefined ? (actions.get(event[0])?.get(event[1])?.all ?? []) : exactly(event),
    }
  },
} as const

/** Things that are found by an event. */
export type ByEvent<One> = {
  readonly at: (event: ProjectEvent) => readonly One[]
  readonly within: (event: ProjectEvent) => readonly One[]
}
