import { AsyncLocalStorage } from 'node:async_hooks'
import { subscribe } from 'node:diagnostics_channel'
import { IncomingMessage, ServerResponse } from 'node:http'
import process from 'node:process'
import type { EventOf } from '@reflex/counting'
import { note } from '@reflex/strangers'
import { handOver } from '../outside/hand-over.ts'
import { print } from '../outside/print.ts'
import { runtime } from '../outside/runtime.ts'
import { Answers } from '../src/program/answers.ts'
import { projectIn } from '../src/program/project.ts'
import { RunsOn } from '../src/program/runs-on.ts'
import { ServerVocabulary, type SaidOfServer } from '../src/program/server-vocabulary.ts'
import { Surroundings } from '../src/program/surroundings.ts'

export { ServerVocabulary, type SaidOfServer }

const PATIENCE = 5000

export type ToldByServer<Words extends ServerVocabulary> = {
  /** The address of the project at Reflex, such as `https://reflex.example/mona/harbour`. */
  readonly reflex: string | null
  /** The key of its account for sites, for several servers behind one address. */
  readonly key?: string | null
  /** The version of the server; null while its makers work on it, and then nothing is told. */
  readonly version: string | null
  /** The same as what the makers hand to Reflex. */
  readonly vocabulary: Words
}

/** The request that is being answered. */
type Answering = { readonly path: string; isTold: boolean }

const lost = (why: string): void =>
  note({ level: 'warn', what: 'Reflex did not take what this server told', why })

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
}: ToldByServer<Words>) => {
  const said = Surroundings.said(process.env)
  const by = Surroundings.cause(process.env)
  const isQuiet = said === 'off' || (said === null && by === 'test') || version === null
  const to = isQuiet || reflex === null || projectIn(reflex) === null ? null : reflex

  const send = async (message: string): Promise<void> => {
    if (to === null) return
    if (said === 'print') {
      print(to, message)
      return
    }
    try {
      const answer = await fetch(to, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(key !== null && { authorization: `Bearer ${key}` }),
        },
        body: message,
        redirect: 'manual',
        signal: AbortSignal.timeout(PATIENCE),
      })
      const words = await answer.text()
      if (!answer.ok) lost(answer.status === 400 ? words : `it answered ${answer.status}`)
    } catch (error) {
      lost(String(error))
    }
  }

  const answers = Answers.of(vocabulary, {
    version: version ?? '',
    by,
    on: RunsOn.of(runtime(), vocabulary.platforms),
    after: (milliseconds, then) => setTimeout(then, milliseconds).unref(),
    send: (message) => void send(message),
  })

  const answering = new AsyncLocalStorage<Answering>()
  const error = (thrown: unknown, path?: string): void => {
    if (to === null) return
    const request = answering.getStore()
    if (request !== undefined) request.isTold = true
    answers.error(thrown, path ?? request?.path)
  }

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
      answers.answered(path, response.statusCode, isTold)
    })
    process.on('uncaughtExceptionMonitor', (thrown) => error(thrown))
    process.on('exit', () => {
      const rest = answers.rest()
      if (rest === null) return
      if (said === 'print') print(to, rest)
      else handOver(to, key, rest)
    })
  }

  return {
    /** Something that happened, in the words of the vocabulary. */
    event: (...event: EventOf<Words['events']>): void => {
      if (to !== null) answers.event(...event)
    },

    /** An error that the server caught itself. Bun does not say to which path it belongs. */
    error,

    /** A request that was answered, for a server that Node does not tell of. */
    answered: (path: string, status: number): void => {
      if (to !== null) answers.answered(path, status)
    },
  }
}
