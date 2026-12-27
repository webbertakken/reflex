import type { EventList } from '@reflex/counting'
import type { KnownSentence } from '@reflex/problems'
import { commonSentences } from './common-sentences.ts'

/** The vocabulary of a site, as its makers hand it to Reflex. */
export type SiteVocabulary<Own extends EventList = EventList> = {
  readonly users: 'visitors' | 'visits'
  /** The events that the site tells, beside those of a visit, which it tells by itself. */
  readonly events: Own
  /** Where an error can happen, each by how its path begins. */
  readonly steps: readonly ['/', ...string[]]
  readonly platforms?: readonly string[]
  readonly sentences?: readonly KnownSentence[]
}

/** What the makers of a site say of it. All that they leave out has an answer of its own. */
export type SaidOfSite = Partial<Omit<SiteVocabulary, 'events'>> & {
  /** Its pages, such as `/news` and `/orders/[order]`, where a blank is for any word there. */
  readonly pages?: readonly string[]
}

type Whole<Own extends EventList> = Required<SiteVocabulary<Own>>

const NO_EVENTS = {} as const satisfies EventList

const BROWSERS = ['chrome', 'edge', 'firefox', 'safari']

/** The first folder of each page. */
const partsOf = (pages: readonly string[]): readonly ['/', ...string[]] => {
  const folders = pages.flatMap((page) =>
    page
      .split('/')
      .filter((word) => word !== '')
      .slice(0, 1),
  )
  return ['/', ...new Set(folders.map((folder) => `/${folder}`))]
}

function of<const Own extends EventList>(said: SaidOfSite & { readonly events: Own }): Whole<Own>
function of(said: SaidOfSite): Whole<typeof NO_EVENTS>
function of({
  users = 'visitors',
  pages = [],
  steps = partsOf(pages),
  events = NO_EVENTS,
  platforms = BROWSERS,
  sentences = [],
}: SaidOfSite & { readonly events?: EventList }): Whole<EventList> {
  const visit = pages.length === 0 ? {} : { visit: { part: partsOf(pages), page: pages } }
  return {
    users,
    events: { ...visit, ...events },
    steps,
    platforms,
    sentences: [...sentences, ...commonSentences()],
  }
}

/** What a site tells by itself, and what its makers add: docs/specs/009-sending/site.md. */
export const SiteVocabulary = { of } as const
