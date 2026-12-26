import { Clock, FirstPage, PageText, type Answer } from '@reflex/handover'
import type { Counted, LogPage, LogQuestion, News, Refused } from '@reflex/ledger'
import type { Reading } from '@reflex/reading'
import { LogText } from './log-text.ts'
import type { Noted } from './note.ts'
import { PageQuestion } from './page-question.ts'

const KILOBYTE = 1024

/** How many bytes there may be of each: docs/specs/009-sending/messages.md, "What is refused". */
const MOST = 64 * KILOBYTE
const MOST_WITH_LOGS = 1024 * KILOBYTE
const MOST_OF_A_VOCABULARY = 1024 * KILOBYTE

/** What the door asks of a product. The answer is null for as long as that has no vocabulary. */
export type ProductInside = {
  readonly publish: (text: string) => Promise<{ readonly published: true } | Refused>
  readonly take: (text: string) => Promise<Counted | Refused | null>
  readonly logs: (asked: LogQuestion) => Promise<LogPage | null>
  readonly news: (since: number) => Promise<News | null>
}

/** All that is behind the door. */
export type Inside = {
  readonly atHome: boolean
  /** What the makers show to be let in. Without a key nobody is, but for at home. */
  readonly key: string | null
  readonly now: () => number
  /** The time zone of whoever reads, when they name none. */
  readonly zone: string
  /** The names of all products, in the order in which they came. */
  readonly list: () => Promise<readonly string[]>
  /** Whether a product is on the list. One that is not is never asked anything, or it would exist. */
  readonly isListed: (name: string) => Promise<boolean>
  readonly enlist: (name: string) => Promise<void>
  readonly product: (name: string) => ProductInside
  readonly note: (noted: Noted) => void
}

/** A short and plain name, and what is asked for of the product that has it. */
const ADDRESS = /^\/(?<name>[a-z][\da-z-]{0,39})(?<logs>\/logs)?$/

/** The names of this machine, for itself alone. */
const OWN_NAMES: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]'])

/** What no answer is without, so that no page of another site can make use of it. */
const GUARDS = {
  'cache-control': 'no-store',
  'cross-origin-resource-policy': 'same-origin',
  'x-content-type-options': 'nosniff',
}

const say = (status: number, words: string, headers: Record<string, string> = {}): Response =>
  new Response(words === '' ? null : words, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', ...GUARDS, ...headers },
  })

const nothingHere = (): Response => say(404, 'There is nothing here.')

/** The words of a request, or null when there are too many: what it says of its own size is not believed. */
const wordsOf = async ({ body }: Request, most: number): Promise<string | null> => {
  const decoder = new TextDecoder()
  let [words, size] = ['', 0]

  for await (const bytes of body ?? []) {
    size += bytes.length
    if (size > most) return null
    words += decoder.decode(bytes, { stream: true })
  }
  return words + decoder.decode()
}

const digestOf = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))

/** Whether two texts are the same. How long it takes tells nothing about either. */
const isSame = async (one: string, other: string): Promise<boolean> => {
  const [first, second] = await Promise.all([digestOf(one), digestOf(other)])
  return first.every((byte, at) => byte === second[at])
}

/** Whether a browser sends this from the page of another site. Whoever is no browser tells no origin. */
const isFromElsewhere = (request: Request, url: URL): boolean => {
  const origin = request.headers.get('origin')
  return origin !== null && origin !== url.origin
}

const whyOf = (error: unknown): string =>
  error instanceof Error ? `${error.stack}` : String(error)

/** The way in to a Reflex, for products, for their makers and for agents. */
export const Door = {
  of: ({ atHome, key, now, zone, list, isListed, enlist, product, note }: Inside) => {
    const listed = async (name: string): Promise<ProductInside | null> =>
      (await isListed(name)) ? product(name) : null

    const isMaker = async (request: Request): Promise<boolean> =>
      atHome ||
      (key !== null && (await isSame(request.headers.get('authorization') ?? '', `Bearer ${key}`)))

    const tooLong = (most: number): Response => {
      note({ level: 'warn', what: 'more came than there may be' })
      return say(413, `This takes at most ${most / KILOBYTE} KB.`)
    }

    const message = async (name: string, request: Request): Promise<Response> => {
      const most = atHome ? MOST_WITH_LOGS : MOST
      const words = await wordsOf(request, most)
      if (words === null) return tooLong(most)

      const outcome = await (await listed(name))?.take(words)
      if (!outcome) {
        note({ level: 'warn', what: 'a message came for a product that is not here' })
        return say(404, 'There is no such product here.')
      }
      if ('refused' in outcome) {
        note({
          level: 'warn',
          what: 'a message was refused',
          product: name,
          why: outcome.refused,
        })
        return say(400, outcome.refused)
      }
      return say(204, '')
    }

    const keyless = (): Response => {
      note({ level: 'warn', what: 'the key was wrong, or there was none' })
      return say(401, 'This takes the key of its makers.', { 'www-authenticate': 'Bearer' })
    }

    const vocabulary = async (name: string, request: Request): Promise<Response> => {
      if (!(await isMaker(request))) return keyless()

      const words = await wordsOf(request, MOST_OF_A_VOCABULARY)
      if (words === null) return tooLong(MOST_OF_A_VOCABULARY)

      const outcome = await product(name).publish(words)
      if ('refused' in outcome) return say(400, outcome.refused)

      await enlist(name)
      note({ level: 'info', what: 'a vocabulary was published', product: name })
      return say(204, '')
    }

    /** What a product tells, or that it does not answer: then the page is still there. */
    const answerOf = async (name: string, since: number): Promise<Answer> => {
      try {
        return { product: name, news: await product(name).news(since) }
      } catch (error) {
        note({ level: 'error', what: 'a product did not answer', product: name, why: whyOf(error) })
        return { product: name, news: null }
      }
    }

    const firstPage = async (request: Request, { searchParams }: URL): Promise<Response> => {
      if (!(await isMaker(request))) return keyless()

      const clock = now()
      const question = PageQuestion.of(searchParams, { now: clock, zone })
      if ('refused' in question) return say(400, question.refused)

      const { since } = question.read
      const answers = await Promise.all((await list()).map((name) => answerOf(name, since)))
      const page = FirstPage.of(answers, since, Clock.at(clock, question.read.zone))
      return say(200, PageText.of(page), { 'content-type': 'text/markdown; charset=utf-8' })
    }

    const logs = async (name: string, { searchParams }: URL): Promise<Response> => {
      const question: Reading<LogQuestion> = LogText.question(searchParams)
      if ('refused' in question) return say(400, question.refused)

      const page = await (await listed(name))?.logs(question.read)
      return page
        ? say(200, LogText.of(page, searchParams))
        : say(404, 'There is no such product here.')
    }

    const answer = async (request: Request): Promise<Response> => {
      const url = new URL(request.url)
      if (atHome && !OWN_NAMES.has(url.hostname)) {
        note({ level: 'warn', what: 'somebody asked by another name than its own' })
        return say(421, 'This Reflex is at home, and answers there alone.')
      }
      if (request.method !== 'GET' && isFromElsewhere(request, url)) {
        note({ level: 'warn', what: 'a page of another site spoke for a product' })
        return say(403, 'A page of another site may not speak for a product.')
      }

      if (url.pathname === '/' && request.method === 'GET') return firstPage(request, url)

      const asked = ADDRESS.exec(url.pathname)?.groups
      if (asked?.['name'] === undefined) return nothingHere()
      const { name } = asked

      if (asked['logs'] !== undefined) {
        return atHome && request.method === 'GET' ? logs(name, url) : nothingHere()
      }
      if (request.method === 'POST') return message(name, request)
      if (request.method === 'PUT') return vocabulary(name, request)
      return say(405, 'A product takes a message or a vocabulary.', { allow: 'POST, PUT' })
    }

    return async (request: Request): Promise<Response> => {
      try {
        return await answer(request)
      } catch (error) {
        note({ level: 'error', what: 'something broke', why: whyOf(error) })
        return say(500, 'Something broke here. It is written down.')
      }
    }
  },
} as const
