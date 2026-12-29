import type { EventOf } from '@reflex/counting'
import type { KnownSentence } from '@reflex/problems'
import { SiteVocabulary, type SaidOfSite } from '../src/site/site-vocabulary.ts'
import { Teller, type By, type Tab } from '../src/site/teller.ts'

export { SiteVocabulary, type SaidOfSite }

const KEY = 'reflex'

/** So long it waits for an answer, in milliseconds. */
const PATIENCE = 10_000

/** What this tab remembers, or null in a browser that lets no page remember anything. */
const tabHere = (): Tab | null => {
  try {
    const { sessionStorage, navigator } = window
    if (!navigator.cookieEnabled) return null

    const before = sessionStorage.getItem(KEY) ?? ''
    const write = (text: string): void => sessionStorage.setItem(KEY, text)
    // A browser may let a page read there, and refuse what it writes.
    write(before)
    return { before, write }
  } catch {
    return null
  }
}

/** Whether somebody came here from elsewhere, and did not load the page again or go back to it. */
const isFromOutside = (): boolean => {
  const [entry] = performance.getEntriesByType('navigation')
  // Some browsers have neither the entry nor its class.
  const isNew = entry === undefined || !('type' in entry) || entry.type === 'navigate'
  return isNew && !document.referrer.startsWith(`${location.origin}/`)
}

/** Tabs of one site do this one after the other, where the browser knows how. */
const inTurn = async <Answer>(what: () => Promise<Answer>): Promise<Answer> =>
  'locks' in navigator ? navigator.locks.request(KEY, what) : what()

/** Calls it whenever the address changes in a page that stays. An older browser has no event for that. */
const whenItMoves = (then: () => void): void => {
  if ('navigation' in window) {
    window.navigation.addEventListener('currententrychange', then)
    return
  }
  for (const move of ['pushState', 'replaceState'] as const) {
    const before = history[move].bind(history)
    history[move] = (...to) => {
      before(...to)
      then()
    }
  }
}

export type ToldBySite<Words extends SiteVocabulary> = {
  /** The same as what the makers hand to Reflex. */
  readonly vocabulary: Words
  readonly version: string
  /** Where the site calls its small address. */
  readonly path?: string
  /**
   * The path of the page that is shown now, such as `/orders`, for a site that writes it behind a
   * `#`. Otherwise it is that of the address.
   */
  readonly at?: () => string
  /**
   * The address below which the packed scripts lie, when that is not the root of the site, such as
   * `https://files.example/`. On another host they need `crossorigin`, or a browser hides their errors.
   */
  readonly scripts?: string
  /**
   * Under which path the source map of a script is handed over, for one that has no path of its own
   * as a packer sees it, such as `parts/map.js` of `https://tram.example/@part?of=map`. Otherwise it
   * gives null.
   */
  readonly fileOf?: (address: string) => string | null
  /** Whether an error that nothing caught is a fault, for a site that knows its own noise. */
  readonly isFault?: (thrown: unknown) => boolean
  /**
   * Known sentences beside those of the vocabulary, for a site that has many. They are asked for at
   * the first error, so a visit without one never loads them. An error waits until they are there.
   */
  readonly moreSentences?: () => Promise<readonly KnownSentence[]>
  /** Who does what happens now, for a site that knows its own people. A steered browser is a test. */
  readonly by?: () => By
}

/**
 * Tells of this visit, its events and its errors at the small address of the site, and is never in
 * the way: docs/specs/009-sending/site.md. A site calls it once in each page that loads.
 */
export const tellReflex = <const Words extends SiteVocabulary>({
  vocabulary,
  version,
  path = '/reflex',
  at = () => location.pathname,
  scripts = location.origin,
  fileOf,
  isFault = () => true,
  moreSentences,
  by = () => 'person',
}: ToldBySite<Words>) => {
  /** Visits are told one after the other, so an answer that never comes would hold all the others. */
  const ask = (init: RequestInit = {}): Promise<Response> => {
    const patience = new AbortController()
    setTimeout(() => patience.abort(), PATIENCE)
    return fetch(path, { ...init, signal: patience.signal })
  }

  /** One that is lost stays lost. The browser itself writes down which request failed. */
  const send = async (body: string): Promise<void> => {
    await ask({ method: 'POST', body, keepalive: true }).catch(() => null)
  }

  const start = () =>
    Teller.of(vocabulary, version, {
      tab: tabHere,
      isFromOutside: isFromOutside(),
      by: () => (navigator.webdriver ? 'test' : by()),
      userAgent: navigator.userAgent,
      folders: [scripts, location.origin].map((one) => one.replace(/\/?$/, '/')),
      fileOf,
      isFault,
      moreSentences,
      path: at,
      now: Date.now,
      after: (milliseconds, then) => setTimeout(then, milliseconds),
      send,
      inTurn: (what) => void inTurn(what),
    })
  type Started = ReturnType<typeof start>

  const early: ((teller: Started) => void)[] = []
  let teller: Started | null = null

  const tell = (what: (teller: Started) => void): void => {
    if (teller === null) early.push(what)
    else what(teller)
  }

  const begin = (): void => {
    teller = start()
    for (const what of early.splice(0)) what(teller)
  }

  // A page that is only prepared may never be seen, and its tab remembers nothing of it.
  if ('prerendering' in document && document.prerendering === true)
    document.addEventListener('prerenderingchange', begin, { once: true })
  else begin()

  const seen = (): void => tell((one) => one.seen())
  whenItMoves(seen)
  const uncaught = (thrown: unknown, file: string | null = null): void =>
    tell((one) => one.uncaught(thrown, file))
  addEventListener('error', ({ error, message, filename, defaultPrevented }) => {
    if (!defaultPrevented) uncaught(error ?? message, filename)
  })
  addEventListener('unhandledrejection', ({ reason, defaultPrevented }) => {
    if (!defaultPrevented) uncaught(reason)
  })
  addEventListener('pagehide', () => teller?.leave())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') teller?.leave()
    else seen()
  })

  const isOn = async (): Promise<boolean> => {
    const answer = await ask()
    const said = await answer.text()
    // A site may show a page of its own, with status 200, for an address that it does not know.
    if (!answer.ok || (said !== 'on' && said !== 'off'))
      throw new Error(`${path} answered ${answer.status}, neither on nor off`)
    return said === 'on'
  }

  /** A browser that keeps no cookie forgets the switch, so it is asked how that stands now. */
  const turned = async (to: 'on' | 'off'): Promise<boolean> => {
    const { ok } = await ask({ method: 'PUT', body: to })
    return ok && (await isOn()) === (to === 'on')
  }

  return {
    /** Something that happened, in the words of the vocabulary. */
    event: (...event: EventOf<Words['events']>): void => tell((one) => one.event(...event)),

    /** Another page is shown, which is known by itself wherever the address changes. */
    seen,

    /** An error that the site caught itself. */
    error: (thrown: unknown): void => tell((one) => one.error(thrown)),

    /**
     * An error that nothing caught before this was called, for a site that listens from its first
     * line on, and the address of the script that raised it. What is no fault is left out.
     */
    uncaught,

    /**
     * Whether this browser is counted. It asks the server, for no script can read the cookie, and
     * throws when that does not say.
     */
    isOn,

    /** The switch. It says whether that was done. */
    turn: (to: 'on' | 'off'): Promise<boolean> => turned(to).catch(() => false),
  }
}
