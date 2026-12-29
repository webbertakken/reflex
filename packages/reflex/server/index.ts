import { AsyncLocalStorage } from 'node:async_hooks'
import { subscribe } from 'node:diagnostics_channel'
import { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import process from 'node:process'
import type { EventOf } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { SourceSpot } from '@reflex/spots/source-spot'
import { note as inLog, type Noted } from '@reflex/strangers'
import { handOver } from '../outside/hand-over.ts'
import { post } from '../outside/post.ts'
import { print } from '../outside/print.ts'
import { runtime } from '../outside/runtime.ts'
import { projectIn } from '../src/program/project.ts'
import { RunsOn } from '../src/program/runs-on.ts'
import { ServerTeller, type Of } from '../src/program/server-teller.ts'
import { ServerVocabulary, type SaidOfServer } from '../src/program/server-vocabulary.ts'
import { Surroundings } from '../src/program/surroundings.ts'
import { sentenceIn } from '../src/program/thrown.ts'

export { ServerVocabulary, sentenceIn, type SaidOfServer }

export type ToldByServer<Words extends ServerVocabulary> = {
  /** The address of the project at Reflex, such as `https://reflex.example/mona/harbour`. */
  readonly reflex: string | null
  /** The key of its account for sites, for several servers behind one address. */
  readonly key?: string | null
  /** The version of the server; null while its makers work on it, and then nothing is told. */
  readonly version: string | null
  /** The same as what the makers hand to Reflex. */
  readonly vocabulary: Words
  /**
   * The folder of its source, best that of its repository: an error names its line below it. It is the
   * folder that the server starts in, unless this says another.
   */
  readonly folder?: string
  /** Where it writes down that Reflex did not take something, when not in the log of the server. */
  readonly note?: (noted: Noted) => void
}

/** The request that is being answered. */
type Answering = { readonly path: string; isTold: boolean }

const has = <Key extends string>(told: unknown, key: Key): told is Record<Key, unknown> =>
  typeof told === 'object' && told !== null && key in told

const pathOf = ({ url = '/' }: IncomingMessage): string => url.split(/[?#]/, 1)[0] ?? '/'

/**
 * Tells Reflex what this server answers and what goes wrong there: docs/specs/009-sending/server.md.
 * Call it once, before the server listens.
 */
export const tellReflex = <const Words extends ServerVocabulary>({
  reflex,
  key = null,
  version,
  vocabulary,
  folder = '.',
  note = inLog,
}: ToldByServer<Words>) => {
  const said = Surroundings.said(process.env)
  const by = Surroundings.cause(process.env)
  const isQuiet = said === 'off' || (said === null && by === 'test') || version === null
  const to = isQuiet || reflex === null || projectIn(reflex) === null ? null : reflex

  /** What Reflex did not answer yet. */
  const sending = new Set<Promise<unknown>>()
  const send = (message: string): void => {
    if (to === null) return
    if (said === 'print') {
      print(to, message)
      return
    }
    const sent: Promise<unknown> = post({ to, key, note }, message).then(() => sending.delete(sent))
    sending.add(sent)
  }

  const root = resolve(folder)

  const teller = ServerTeller.of(vocabulary, {
    version: version ?? '',
    by,
    on: RunsOn.of(runtime(), vocabulary.platforms),
    now: Date.now,
    after: (milliseconds, then) => setTimeout(then, milliseconds).unref(),
    send,
    spotsOf: (thrown) =>
      thrown instanceof Error ? SourceSpot.spotsIn(thrown.stack ?? '', String(thrown), root) : [],
  })

  const answering = new AsyncLocalStorage<Answering>()
  const toldBy = (its: Pick<typeof teller, 'event' | 'error' | 'answered' | 'ran'>) => ({
    /** Something that happened, in the words of the vocabulary. */
    event: (...event: EventOf<Words['events']>): void => {
      if (to !== null) its.event(...event)
    },

    /**
     * An error that the server caught itself. Bun does not say to which path it belongs. For an
     * error of another process it says the `version` that this one runs.
     */
    error: (thrown: unknown, path?: string, of?: Of): void => {
      if (to === null) return
      // The request that is answered now has nothing to do with an error of another process.
      const request = of === undefined ? answering.getStore() : undefined
      if (request !== undefined) request.isTold = true
      its.error(thrown, path ?? request?.path, of)
    },

    /** A request that was answered, for a server that Node does not tell of. */
    answered: (path: string, status: number): void => {
      if (to !== null) its.answered(path, status)
    },

    /**
     * A job that the server did by itself. It counts as a run, as a request does, so that a repair can
     * be proven by it. Of another process, or a part that is read anew, it says the `version`.
     */
    ran: (of?: Of): void => {
      if (to !== null) its.ran(of)
    },
  })
  const usual = toldBy(teller)

  if (to !== null) {
    const requests = new WeakMap<IncomingMessage, Answering>()
    subscribe('http.server.request.start', (told) => {
      if (!has(told, 'request') || !(told.request instanceof IncomingMessage)) return
      const { request } = told
      const now = { path: pathOf(request), isTold: false }
      requests.set(request, now)
      answering.enterWith(now)
    })
    subscribe('http.server.response.finish', (told) => {
      if (!has(told, 'request') || !(told.request instanceof IncomingMessage)) return
      if (!has(told, 'response') || !(told.response instanceof ServerResponse)) return
      const { request, response } = told
      const { path, isTold } = requests.get(request) ?? { path: pathOf(request), isTold: false }
      teller.answered(path, response.statusCode, isTold)
    })
    process.on('uncaughtExceptionMonitor', (thrown) => usual.error(thrown))
    process.on('exit', () => {
      for (const rest of teller.rest())
        if (said === 'print') print(to, rest)
        else handOver(to, key, rest)
    })
  }

  return {
    ...usual,

    /** The same four, for what an agent or a pipeline caused. All else is of whoever started the server. */
    by: (cause: Cause) => toldBy(teller.by(cause)),

    /** Whether this server tells anything now. */
    isOn: (): boolean => to !== null && teller.isOn(),

    /**
     * The switch, for as long as this process runs. It says whether that was done, for it turns on
     * nothing that the environment turned off.
     */
    turn: (turned: 'on' | 'off'): boolean => {
      teller.turn(turned)
      return turned === 'off' || to !== null
    },

    /**
     * Sends all that waits, and is done once Reflex answered, or after five seconds. A server that
     * hears the signal to stop calls it last. It never throws.
     */
    end: async (): Promise<void> => {
      for (let rest = teller.rest(); rest.length > 0; rest = teller.rest()) rest.forEach(send)
      await Promise.all(sending)
    },
  }
}
