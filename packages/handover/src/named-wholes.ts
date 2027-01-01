import { BLANK, type EventNames } from '@reflex/messages'
import { addressOf } from './event-address.ts'
import type { OneThere } from './happenings.ts'
import { onceAsked } from './once-asked.ts'

/** Things of several kinds that their makers named as a whole, each found by the address without its kind. */
export const NamedWholes = {
  of: (all: readonly OneThere[], { names }: Pick<EventNames, 'names'>) => {
    const kinds = onceAsked(() =>
      Map.groupBy(all, ({ event: [category, action] }) => addressOf([category, action])),
    )
    const named = onceAsked(
      () =>
        new Set(
          names.flatMap(({ name, events: [event, ...others] }) =>
            event === undefined || others.length > 0 || name.includes(BLANK)
              ? []
              : [addressOf(event)],
          ),
        ),
    )
    return {
      /** All of its kinds, or none of what has no kinds or no name. */
      kindsAt: (at: string): readonly OneThere[] => {
        const its = kinds().get(at) ?? []
        return its.some(({ event }) => event.length > 2) && named().has(at) ? its : []
      },
    }
  },
} as const
