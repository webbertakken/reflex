import type { EventList } from '@reflex/counting'
import type { KnownSentence } from '@reflex/problems'
import { programSentences } from './program-sentences.ts'
import { PLATFORMS } from './runs-on.ts'

/** The vocabulary of a product that has a server, as its makers hand it to Reflex. */
export type ServerVocabulary<Own extends EventList = EventList> = {
  readonly users: 'visitors' | 'visits'
  readonly events: Own
  /** Where an error can happen: a route, or a part of the pages beside it. */
  readonly steps: readonly string[]
  readonly platforms: readonly string[]
  readonly sentences: readonly KnownSentence[]
}

/** What the makers of a server say of it. */
export type SaidOfServer<Own extends EventList> = {
  /** Its routes, such as `/news` and `/orders/[order]`, where a blank is for any word there. */
  readonly routes?: readonly string[]
  readonly events?: Own
  readonly platforms?: readonly string[]
  readonly sentences?: readonly KnownSentence[]
  /** The vocabulary of the pages of the same product, for a product has one. */
  readonly beside?: ServerVocabulary
}

const NO_EVENTS = {} as const satisfies EventList

const NO_PAGES: ServerVocabulary = {
  users: 'visits',
  events: NO_EVENTS,
  steps: [],
  platforms: [],
  sentences: [],
}

const all = <One>(...lists: readonly (readonly One[])[]): readonly One[] => [
  ...new Set(lists.flat()),
]

function of<const Own extends EventList = typeof NO_EVENTS>(
  said: SaidOfServer<Own>,
): ServerVocabulary<Own>
function of({
  routes = [],
  events = NO_EVENTS,
  platforms = PLATFORMS,
  sentences = [],
  beside = NO_PAGES,
}: SaidOfServer<EventList>): ServerVocabulary {
  const known = [...sentences, ...beside.sentences]
  const words = new Set(known.map((sentence) => sentence.words))
  return {
    users: beside.users,
    events: { ...beside.events, ...events },
    steps: all(['/'], routes, beside.steps),
    platforms: all(platforms, beside.platforms),
    sentences: [
      ...known,
      ...programSentences('product').filter((sentence) => !words.has(sentence.words)),
    ],
  }
}

/** What a server tells by itself, and what its makers add: docs/specs/009-sending/server.md. */
export const ServerVocabulary = { of } as const
