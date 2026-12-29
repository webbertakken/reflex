import type { EventOf, ProjectEvent } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { PageOfSite } from '../site/page-of-site.ts'
import { Gathered } from './gathered.ts'
import type { ServerVocabulary } from './server-vocabulary.ts'
import { sentenceIn } from './thrown.ts'

/**
 * What goes into one message of a server: docs/specs/009-sending/messages.md. There may be 100 errors
 * in it, but with ten spots each those would be longer than Reflex takes.
 */
const MOST_EVENTS = 100
const MOST_ERRORS = 50
const MOST_RUNS = 10_000

const BROKEN = 500

/** So much later than it was due, a timer is taken for lost: a Worker may be stopped in between. */
const LOST = 1000

/** All that is outside of it. */
export type AroundServer = {
  readonly version: string
  readonly by: Cause
  readonly on: { readonly [platform: string]: string | null }
  readonly now: () => number
  readonly after: (milliseconds: number, then: () => void) => void
  readonly send: (message: string) => void
  /** How many milliseconds an error waits for others, and how many everything else does. */
  readonly waits?: { readonly error: number; readonly rest: number }
  /** Where in the code an error arose: in the packed code of a Worker, or in the source of a server. */
  readonly spotsOf?: (thrown: unknown) => readonly string[]
}

type Told = {
  readonly step: string
  readonly words: string | undefined
  readonly at: readonly string[] | undefined
}

export type Answers<Vocabulary extends ServerVocabulary> = ReturnType<typeof Answers.of<Vocabulary>>

/** What a server tells of what it answers: docs/specs/009-sending/server.md. */
export const Answers = {
  of: <Vocabulary extends ServerVocabulary>(
    vocabulary: Vocabulary,
    {
      version,
      by,
      on,
      now,
      after,
      send,
      waits = { error: 1000, rest: 60_000 },
      spotsOf = () => [],
    }: AroundServer,
  ) => {
    let runs = 0
    const [events, errors] = [
      Gathered.upTo<ProjectEvent>(MOST_EVENTS),
      Gathered.upTo<Told>(MOST_ERRORS),
    ]
    /** When what waits is told, and never while nothing does. */
    let due = Infinity

    /** The route that fits, and otherwise the longest with which the path begins. */
    const stepOf = (path: string): string =>
      PageOfSite.page(path, vocabulary.steps) ?? PageOfSite.part(path, vocabulary.steps)

    /** All that waits as one message, or null when nothing does. */
    const taken = (): string | null => {
      const [ran, happened, broke] = [Math.min(runs, MOST_RUNS), events.taken(), errors.taken()]
      if (ran + happened.length + broke.length === 0) return null

      runs -= ran
      return JSON.stringify({
        place: 'server',
        version,
        by,
        runs: ran,
        events: happened.map(({ one, times }) => (times === 1 ? one : { event: one, times })),
        errors: broke.map(({ one, times }) => ({
          ...one,
          on,
          times: times === 1 ? undefined : times,
        })),
      })
    }

    function tell(): void {
      due = Infinity
      const message = taken()
      if (message !== null) send(message)
      if (runs + events.size() + errors.size() > 0) tellWithin(waits.rest)
    }

    function tellWithin(milliseconds: number): void {
      const at = now() + milliseconds
      const isLost = due + LOST < now()
      if (due <= at && !isLost) return

      due = at
      after(milliseconds, () => {
        // What was due before it has told everything already.
        if (due === at) tell()
      })
    }

    const add = (isFull: boolean, milliseconds: number): void => {
      if (isFull) tell()
      else tellWithin(milliseconds)
    }

    const went = (path: string, words: string | undefined, at: readonly string[]): void =>
      add(
        errors.add({ step: stepOf(path), words, at: at.length === 0 ? undefined : at }),
        waits.error,
      )

    return {
      event: (...event: EventOf<Vocabulary['events']>): void => add(events.add(event), waits.rest),

      /** An error, and the path of the request that it belongs to. */
      error: (thrown: unknown, path = '/'): void =>
        went(path, sentenceIn(thrown, vocabulary) ?? undefined, spotsOf(thrown)),

      /** One request that was answered. Of an error that was told already only the request counts. */
      answered: (path: string, status: number, isTold = false): void => {
        runs += 1
        tellWithin(waits.rest)
        if (status >= BROKEN && !isTold) went(path, undefined, [])
      },

      /** A job that it did. */
      ran: (): void => {
        runs += 1
        tellWithin(waits.rest)
      },

      /** What still waits at the end. */
      rest: taken,
    }
  },
} as const
