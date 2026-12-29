import type { EventOf, ProjectEvent } from '@reflex/counting'
import { RecognisedSentence, type KnownSentence } from '@reflex/problems'
import { Stack } from '@reflex/spots/stack'
import { BrowserName } from './browser-name.ts'
import { PageOfSite } from './page-of-site.ts'
import type { SiteVocabulary } from './site-vocabulary.ts'

/** As many events and errors as go into one message: docs/specs/009-sending/messages.md. */
const MOST = 100

/** An error that is nowhere the same twice would else tell for as long as somebody stays. */
const MOST_UNKNOWN_IN_A_STEP = 5

const A_SECOND = 1000

const A_DAY = 86_400_000

/**
 * What is of an extension of the browser, and what browsers raise when an element is measured a
 * moment later than it changed.
 */
const NO_FAULT = /-extension:\/\/|ResizeObserver loop/

/** What a tab remembers until it closes: what the pages before this one wrote there. */
export type Tab = { readonly before: string; readonly write: (text: string) => void }

export type By = 'person' | 'test'

/** All that is outside of the teller. */
export type InPage = {
  /** Asked for only where visitors are counted. Null when the browser may not remember anything. */
  readonly tab: () => Tab | null
  /** Whether somebody came to this page from elsewhere, and did not only load it again. */
  readonly isFromOutside: boolean
  /** Who does what happens now. */
  readonly by: () => By
  readonly userAgent: string
  /** The addresses below which the scripts of the site lie. Each ends in a `/`. */
  readonly folders: readonly string[]
  /** Under which path the site hands over the source map of a script, where that is not its own. */
  readonly fileOf?: ((address: string) => string | null) | undefined
  /** Whether what nothing caught is a fault, for a site that knows its own noise. */
  readonly isFault: (thrown: unknown) => boolean
  /** Loads known sentences that the page does not have yet, and fails when they are not there. */
  readonly moreSentences?: (() => Promise<readonly KnownSentence[]>) | undefined
  readonly path: () => string
  /** The moment, in milliseconds since 1970. */
  readonly now: () => number
  readonly after: (milliseconds: number, then: () => void) => void
  /** Sends it, and is done once it was answered or lost. */
  readonly send: (message: string) => Promise<void>
  /** Does this once no other tab of the site is doing the same. */
  readonly inTurn: (what: () => Promise<void>) => void
}

type Waiting = {
  readonly runs: 0 | 1
  readonly visitor?: true
  readonly events: readonly ProjectEvent[]
  readonly errors: readonly {
    readonly step: string
    /** Undefined when it is unknown, which JSON leaves out. */
    readonly words: string | undefined
    readonly on: object
    /** As the site lists it, and undefined when it does not. */
    readonly page: string | undefined
    /** The same goes for an error without a spot. */
    readonly at: readonly string[] | undefined
    /** The spots of each unknown error that was told in this step before, if this is one. */
    readonly earlier: readonly unknown[] | undefined
  }[]
}

/** Whatever was thrown, as words. What cannot be written has none. */
const wordsOf = (error: unknown): string => {
  try {
    return String(error)
  } catch {
    return ''
  }
}

const stackOf = (error: unknown): string => (error instanceof Error && error.stack) || ''

/** What a page tells of a visit: docs/specs/009-sending/site.md, "What runs in the page". */
export const Teller = {
  of: <const Words extends SiteVocabulary>(
    { users, events: list, steps, platforms = [], sentences = [] }: Words,
    version: string,
    {
      isFromOutside,
      by,
      userAgent,
      folders,
      fileOf,
      isFault,
      moreSentences,
      path,
      now: clock,
      after,
      send,
      inTurn,
      ...page
    }: InPage,
  ) => {
    const tab = users === 'visitors' ? page.tab() : null
    const told = new Set(tab?.before.split('\n'))

    const browser = BrowserName.of(userAgent)
    const isNamed = browser !== null && platforms.includes(browser.name)
    const on = isNamed ? { [browser.name]: browser.version } : {}

    let waiting: Waiting | null = null

    /** Sends all that waits. */
    const tell = (inOrder: typeof inTurn): void => {
      if (waiting === null) return
      const message = JSON.stringify({ version, by: by(), ...waiting })
      const isOfVisitor = waiting.visitor === true
      waiting = null

      if (isOfVisitor) inOrder(() => send(message))
      else void send(message)
    }

    const add = ({ events = [], errors = [], ...more }: Partial<Waiting>): void => {
      if (waiting === null) after(A_SECOND, () => tell(inTurn))
      const before = waiting ?? { runs: 0, events: [], errors: [] }
      const now = {
        ...before,
        ...more,
        events: [...before.events, ...events],
        errors: [...before.errors, ...errors],
      }
      waiting = now
      if (now.events.length + now.errors.length === MOST) tell(inTurn)
    }

    /** Tells it the first time in a visit, and never again. */
    const once = (what: string, more: Partial<Waiting>): void => {
      if (told.has(what)) return
      told.add(what)
      tab?.write([...told].join('\n'))
      add(more)
    }

    const { part: parts = [], page: pages = [] } = list['visit'] ?? {}

    /** Another day in UTC is another visit, and so is another version: a tab can stay for weeks. */
    const visit = (): string => `${Math.floor(clock() / A_DAY)} ${version}`

    /** Begins a visit, unless this one goes on. What the one before it told is told anew. */
    const begin = (): void => {
      if (told.has(visit())) return
      told.clear()
      once(visit(), tab === null ? { runs: 1 } : { runs: 1, visitor: true })
      seen()
    }

    /** The spots of each unknown error that this visit told in a step. */
    const unknownIn = (step: string): readonly unknown[] => {
      const begins = JSON.stringify([step, null, 0]).slice(0, -2)
      return [...told].flatMap((what): readonly unknown[] =>
        what.startsWith(begins) ? [JSON.parse(what.slice(begins.length, -1))] : [],
      )
    }

    let all: Promise<readonly KnownSentence[]> | null = null

    /** Tells an error of this path, whose words are looked up among these sentences. */
    const met = (thrown: unknown, where: string, among: readonly KnownSentence[]): void => {
      begin()
      const step = PageOfSite.part(where, steps)
      const itself = PageOfSite.page(where, pages) ?? undefined
      const said = wordsOf(thrown)
      const words = RecognisedSentence.in(said, among)?.words
      const at = Stack.spotsIn(stackOf(thrown), said, folders, fileOf)
      // Only Reflex can say whether two of them arose in one file of the makers, so it hears of both.
      const earlier = words === undefined ? unknownIn(step) : undefined
      if (earlier?.length === MOST_UNKNOWN_IN_A_STEP) return

      once(JSON.stringify([step, words, earlier && at]), {
        errors: [{ step, words, on, page: itself, at: at.length === 0 ? undefined : at, earlier }],
      })
    }

    const error = (thrown: unknown): void => {
      const here = path()
      if (moreSentences === undefined) {
        met(thrown, here, sentences)
        return
      }
      all ??= moreSentences().then(
        (more) => [...sentences, ...more],
        () => sentences,
      )
      void all.then((among) => met(thrown, here, among))
    }

    const happened = (event: ProjectEvent): void => {
      begin()
      once(JSON.stringify(event), { events: [event] })
    }

    /** Tells which page this is, and in which part of the site, as far as the vocabulary has them. */
    function seen(): void {
      begin()
      const part = PageOfSite.part(path(), parts)
      if (parts.includes(part)) happened(['visit', 'part', part])
      const itself = PageOfSite.page(path(), pages)
      if (itself !== null) happened(['visit', 'page', itself])
    }

    if (tab === null && !isFromOutside) told.add(visit())
    seen()

    return {
      event: (...event: EventOf<Words['events']>): void => happened(event),

      /** For a page that is shown without loading another one. */
      seen,

      /** For an error that the site caught itself. */
      error,

      /** For one that nothing caught, with the file that raised it when the browser names one. */
      uncaught: (thrown: unknown, file: string | null): void => {
        if (file !== null && !folders.some((folder) => file.startsWith(folder))) return
        if (!NO_FAULT.test(stackOf(thrown) + wordsOf(thrown)) && isFault(thrown)) error(thrown)
      },

      /** Sends what waits at once, for a page that is left has no time to wait for its turn. */
      leave: (): void => tell((what) => void what()),
    }
  },
} as const
