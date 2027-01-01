import { onceFor, type ProjectEvent } from '@reflex/counting'

/** Where an event is, behind the page of what happens. */
export const addressOf = onceFor((event: ProjectEvent): string =>
  event.map((word) => encodeURIComponent(String(word))).join('/'),
)
