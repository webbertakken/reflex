import type { ProjectEvent } from '@reflex/counting'
import type { CalledTogether } from '@reflex/messages'

type Kind = { readonly name: string; readonly events: readonly [ProjectEvent] }

/**
 * What a name that stands for several events is made of, each by its own word. Of a question with
 * one answer, such as where people come from, these are what somebody wants to know.
 */
export const kindsOf = (
  { name, events }: Pick<CalledTogether, 'name' | 'events'>,
  /** What a kind is called, or nothing where nobody knows a word for it. */
  kindOf: (event: ProjectEvent) => string | undefined,
): readonly Kind[] => events.map((event) => ({ name: kindOf(event) ?? name, events: [event] }))
