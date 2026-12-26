import type { EventOf, ProductEvent } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { KnownSentence } from '@reflex/problems'
import { PageOfSite } from '@reflex/site/page-of-site'
import type { ServerVocabulary } from './server-vocabulary.ts'
import { wordsOf } from './thrown.ts'

/** What goes into one message of a server: docs/specs/009-sending/messages.md. */
const MOST = 100
const MOST_RUNS = 10_000

const A_SECOND = 1000
const A_MINUTE = 60 * A_SECOND

const BROKEN = 500

/** All that is outside of it. */
export type AroundServer = {
  readonly version: string
  readonly by: Cause
  readonly on: { readonly [platform: string]: string | null }
  readonly after: (milliseconds: number, then: () => void) => void
  readonly send: (message: string) => void
}

type Told = { readonly step: string; readonly words: string | undefined }

/** What a server tells of what it answers: docs/specs/009-sending/server.md. */
export const Answers = {
  of: <Vocabulary extends ServerVocabulary>(
    { steps, sentences }: Vocabulary,
    { version, by, on, after, send }: AroundServer,
  ) => {
    let runs = 0
    let events: ProductEvent[] = []
    let errors: Told[] = []
    let isDueSoon = false
    let isDue = false

    /** The route that fits, and otherwise the longest with which the path begins. */
    const stepOf = (path: string): string =>
      PageOfSite.page(path, steps) ?? PageOfSite.part(path, steps)

    /** All that waits as one message, or null when nothing does. */
    const taken = (): string | null => {
      if (runs + events.length + errors.length === 0) return null

      const now = Math.min(runs, MOST_RUNS)
      const message = { place: 'server', version, by, runs: now, events, errors }
      runs -= now
      events = []
      errors = []
      return JSON.stringify({ ...message, errors: message.errors.map((one) => ({ ...one, on })) })
    }

    const tell = (): void => {
      const message = taken()
      if (message !== null) send(message)
    }

    const soon = (): void => {
      if (isDueSoon) return
      isDueSoon = true
      after(A_SECOND, () => {
        isDueSoon = false
        tell()
      })
    }

    const inAMinute = (): void => {
      if (isDue) return
      isDue = true
      after(A_MINUTE, () => {
        isDue = false
        // What is due within a second takes the requests along.
        if (!isDueSoon) tell()
      })
    }

    const went = (path: string, words: string | undefined): void => {
      if (errors.length === MOST) return
      errors.push({ step: stepOf(path), words })
      soon()
    }

    return {
      event: (...event: EventOf<Vocabulary['events']>): void => {
        if (events.length === MOST) return
        events.push(event)
        soon()
      },

      /** An error, and the path of the request that it belongs to. */
      error: (thrown: unknown, path = '/'): void =>
        went(path, KnownSentence.in(wordsOf(thrown), sentences)?.words),

      /** One request that was answered. Of an error that was told already only the request counts. */
      answered: (path: string, status: number, isTold = false): void => {
        runs += 1
        inAMinute()
        if (status >= BROKEN && !isTold) went(path, undefined)
      },

      /** What still waits as the process ends. */
      rest: taken,
    }
  },
} as const
