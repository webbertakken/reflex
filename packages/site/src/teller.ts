import type { EventList, EventOf, ProductEvent } from '@reflex/counting'
import { KnownSentence } from '@reflex/problems'
import { Stack } from '@reflex/spots/stack'
import { BrowserName } from './browser-name.ts'

/** As many events and errors as go into one message: docs/specs/009-sending/messages.md. */
const MOST = 100

const A_SECOND = 1000

/** Browsers raise it when an element is measured a moment later than it changed, which is no fault. */
const NO_FAULT = 'ResizeObserver loop'

const OF_AN_EXTENSION = /-extension:\/\//

/** The vocabulary of a site, as its makers hand it to Reflex. */
export type SiteVocabulary = {
  readonly users: 'visitors' | 'visits'
  readonly events: EventList
  /** The pages of the site, each by how its path begins. */
  readonly steps: readonly ['/', ...string[]]
  readonly platforms?: readonly string[]
  readonly sentences?: readonly KnownSentence[]
}

/** What a tab remembers until it closes. */
export type Tab = { readonly read: () => string | null; readonly write: (text: string) => void }

/** All that is outside of the teller. */
export type InPage = {
  /** Null when the browser may not remember anything. */
  readonly tab: Tab | null
  /** Whether somebody came to this page from elsewhere, and did not only load it again. */
  readonly isFromOutside: boolean
  /** Whether a program steers the browser. */
  readonly isSteered: boolean
  readonly userAgent: string
  readonly origin: string
  readonly path: () => string
  readonly after: (milliseconds: number, then: () => void) => void
  /** Sends it, and is done once it was answered or lost. */
  readonly send: (message: string) => Promise<void>
  /** Does this once no other tab of the site is doing the same. */
  readonly inTurn: (what: () => Promise<void>) => void
}

type Waiting = {
  readonly runs: 0 | 1
  readonly visitor?: true
  readonly events: readonly ProductEvent[]
  readonly errors: readonly {
    readonly step: string
    /** Undefined when it is unknown, which JSON leaves out. */
    readonly words: string | undefined
    readonly on: object
    /** The same goes for an error without a spot. */
    readonly at: readonly string[] | undefined
  }[]
}

const isWithin = (path: string, step: string): boolean =>
  path === step || path.startsWith(step.endsWith('/') ? step : `${step}/`)

/** The longest that fits. Every path begins with `/`, which is always a step. */
const stepOf = (path: string, steps: SiteVocabulary['steps']): string =>
  steps
    .filter((step) => isWithin(path, step))
    .reduce((longest, step) => (step.length > longest.length ? step : longest), '/')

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
    { users, steps, platforms = [], sentences = [] }: Words,
    version: string,
    { isFromOutside, isSteered, userAgent, origin, path, after, send, inTurn, ...page }: InPage,
  ) => {
    const tab = users === 'visitors' ? page.tab : null
    const told = new Set(tab?.read()?.split('\n'))
    const by = isSteered ? 'test' : 'person'

    const browser = BrowserName.of(userAgent)
    const isNamed = browser !== null && platforms.includes(browser.name)
    const on = isNamed ? { [browser.name]: browser.version } : {}

    let waiting: Waiting | null = null

    /** Sends all that waits. */
    const tell = (inOrder: typeof inTurn): void => {
      if (waiting === null) return
      const message = JSON.stringify({ version, by, ...waiting })
      const isOfVisitor = waiting.visitor === true
      waiting = null

      if (isOfVisitor) inOrder(() => send(message))
      else void send(message)
    }

    const add = (more: (before: Waiting) => Partial<Waiting>): void => {
      if (waiting === null) after(A_SECOND, () => tell(inTurn))
      const before = waiting ?? { runs: 0, events: [], errors: [] }
      const now = { ...before, ...more(before) }
      waiting = now
      if (now.events.length + now.errors.length === MOST) tell(inTurn)
    }

    /** Tells it the first time in a visit, and never again. */
    const once = (what: string, more: (before: Waiting) => Partial<Waiting>): void => {
      if (told.has(what)) return
      told.add(what)
      tab?.write([...told].join('\n'))
      add(more)
    }

    const error = (thrown: unknown): void => {
      const step = stepOf(path(), steps)
      const said = wordsOf(thrown)
      const words = KnownSentence.in(said, sentences)?.words
      const at = Stack.spotsIn(stackOf(thrown), said, origin)
      once(JSON.stringify([step, words]), ({ errors }) => ({
        errors: [...errors, { step, words, on, at: at.length === 0 ? undefined : at }],
      }))
    }

    if (tab !== null) once('visit', () => ({ runs: 1, visitor: true }))
    else if (isFromOutside) add(() => ({ runs: 1 }))

    return {
      event: (...event: EventOf<Words['events']>): void => {
        once(JSON.stringify(event), ({ events }) => ({ events: [...events, event] }))
      },

      /** For an error that the site caught itself. */
      error,

      /** For one that nothing caught, with the file that raised it when the browser names one. */
      uncaught: (thrown: unknown, file: string | null): void => {
        if (file !== null && !file.startsWith(`${origin}/`)) return
        if (OF_AN_EXTENSION.test(stackOf(thrown)) || wordsOf(thrown).includes(NO_FAULT)) return
        error(thrown)
      },

      /** Sends what waits at once, for a page that is left has no time to wait for its turn. */
      leave: (): void => tell((what) => void what()),
    }
  },
} as const
