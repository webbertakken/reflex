import type { EventOf } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { StackOfWorker } from '@reflex/spots/stack-of-worker'
import { note as inLog, type Noted } from '@reflex/strangers'
import { post } from '../outside/post.ts'
import type { Fetching } from '../src/fetching.ts'
import { Answers } from '../src/program/answers.ts'
import { projectIn } from '../src/program/project.ts'
import { ServerVocabulary, type SaidOfServer } from '../src/program/server-vocabulary.ts'

export { ServerVocabulary, type SaidOfServer }

/** Somewhat less than the 30 seconds for which a Worker may go on after its answer. */
const WAITS = { error: 5000, rest: 5000 }

const spotsOf = (thrown: unknown): readonly string[] =>
  thrown instanceof Error ? StackOfWorker.spotsIn(thrown.stack ?? '', String(thrown)) : []

export type ToldByWorker<Words extends ServerVocabulary> = {
  /** The address of the project at Reflex, such as `https://reflex.example/mona/harbour`. */
  readonly reflex: string | null
  /** The key of its account for sites, for a Worker sends from the addresses of many others. */
  readonly key?: string | null
  /** The version of the Worker; null while its makers work on it, and then nothing is told. */
  readonly version: string | null
  /** The same as what the makers hand to Reflex. */
  readonly vocabulary: Words
  /** That of `cloudflare:workers`, which goes for a request, a cron and a Durable Object alike. */
  readonly waitUntil: (promise: Promise<unknown>) => void
  /** Where it writes down that Reflex did not take something, when not in the log of the server. */
  readonly note?: (noted: Noted) => void
  /**
   * What takes a message to Reflex, when not the public road, which leads no Worker to another of its
   * own zone: `(address, init) => env.REFLEX.fetch(address, init)`.
   */
  readonly fetch?: Fetching
}

/**
 * Tells Reflex what a Worker counts and what goes wrong there: docs/specs/009-sending/server.md. It
 * does nothing by itself, so a module may call it at its top.
 */
export const tellReflex = <const Words extends ServerVocabulary>({
  reflex,
  key = null,
  version,
  vocabulary,
  waitUntil,
  note = inLog,
  fetch,
}: ToldByWorker<Words>) => {
  const to = version === null || reflex === null || projectIn(reflex) === null ? null : reflex

  const answersOf = (by: Cause): Answers<Words> =>
    Answers.of(vocabulary, {
      version: version ?? '',
      by,
      on: {},
      now: Date.now,
      waits: WAITS,
      spotsOf,
      after: (milliseconds, then) =>
        waitUntil(
          new Promise<void>((resolve) => {
            setTimeout(() => {
              then()
              resolve()
            }, milliseconds)
          }),
        ),
      send: (message) => {
        if (to !== null) waitUntil(post({ to, key, note, fetch }, message))
      },
    })

  /** A message has one cause, so what waits is gathered by it. */
  const waiting = new Map<Cause, Answers<Words>>()

  const toldBy = (by: Cause) => {
    const answers = waiting.get(by) ?? answersOf(by)
    waiting.set(by, answers)

    return {
      /** Something that happened, in the words of the vocabulary. */
      event: (...event: EventOf<Words['events']>): void => {
        if (to !== null) answers.event(...event)
      },

      /** An error that the Worker caught, and the path of the request that it belongs to. */
      error: (thrown: unknown, path?: string): void => {
        if (to !== null) answers.error(thrown, path)
      },

      /**
       * A request that was answered. From 500 on it is an unknown error in its route, unless `isTold`
       * says that the error itself was handed over.
       */
      answered: (path: string, status: number, isTold = false): void => {
        if (to !== null) answers.answered(path, status, isTold)
      },

      /** A job that the Worker did by itself, such as at a set time. It counts as a run, as a request does. */
      ran: (): void => {
        if (to !== null) answers.ran()
      },
    }
  }

  return {
    ...toldBy('person'),

    /** The same four, for what a pipeline, an agent or a test caused. All else is of a person. */
    by: toldBy,
  }
}
