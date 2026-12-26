import {
  Choice,
  Clock,
  FactPage,
  FindPage,
  FirstPage,
  PageText,
  ProblemPage,
  ProductPage,
  type Decided,
} from '@reflex/handover'
import {
  FactAt,
  type Counted,
  type Done,
  type FactNow,
  type FoundHere,
  type LogPage,
  type LogQuestion,
  type News,
  type ProblemWhole,
  type ProductWhole,
  type Refused,
} from '@reflex/ledger'
import { PageHtml, styleWith, type Setting } from '@reflex/page'
import type { Reading } from '@reflex/reading'
import { Decision } from './decision.ts'
import { LogText } from './log-text.ts'
import { Looked } from './looked.ts'
import type { Noted } from './note.ts'
import { PageQuestion } from './page-question.ts'

const KILOBYTE = 1024

/** How many bytes there may be of each: docs/specs/009-sending/messages.md, "What is refused". */
const MOST = 64 * KILOBYTE
const MOST_WITH_LOGS = 1024 * KILOBYTE
const MOST_OF_A_VOCABULARY = 1024 * KILOBYTE
const MOST_OF_A_DECISION = KILOBYTE

/** What the door asks of a product. The answer is null for as long as that has no vocabulary. */
export type ProductInside = {
  readonly publish: (text: string) => Promise<{ readonly published: true } | Refused>
  readonly take: (text: string) => Promise<Counted | Refused | null>
  readonly logs: (asked: LogQuestion) => Promise<LogPage | null>
  readonly news: (since: number) => Promise<News | null>
  readonly fact: (fact: FactAt) => Promise<FactNow | null>
  readonly find: (words: readonly string[]) => Promise<FoundHere | null>
  readonly whole: () => Promise<ProductWhole | null>
  readonly problem: (number: number) => Promise<ProblemWhole | null>
  readonly decide: (decided: Decided) => Promise<Done | Refused | null>
}

/** What a page asks for by itself: its typefaces and its script. */
export type PageFiles = {
  readonly paths: Setting['files']
  readonly at: (
    path: string,
  ) => { readonly type: string; readonly bytes: Uint8Array<ArrayBuffer> } | null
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
  readonly files: PageFiles
  readonly note: (noted: Noted) => void
}

/** A short and plain name, and what is asked for of the product that has it. */
const ADDRESS = /^\/(?<name>[a-z][\da-z-]{0,39})(?:\/(?<within>.+))?$/

const PROBLEM = /^[1-9]\d{0,14}$/

/** What a person can decide about, by its address within a product. */
const aboutIn = (within: string): Decided['about'] | null => {
  if (within === 'trust') return within
  return PROBLEM.test(within) ? Number(within) : FactAt.read(within)
}

/** The names of this machine, for itself alone. */
const OWN_NAMES: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]'])

/** What no answer is without, so that no page of another site can make use of it. */
const GUARDS = {
  'cache-control': 'no-store',
  'cross-origin-resource-policy': 'same-origin',
  'x-content-type-options': 'nosniff',
}

const MARKDOWN = 'text/markdown; charset=utf-8'

const say = (status: number, words: string, headers: Record<string, string> = {}): Response =>
  new Response(words === '' ? null : words, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', ...GUARDS, ...headers },
  })

/** What the page may do: ask this Reflex alone, and show no script or style but its own. */
const boundsOf = async (style: string): Promise<string> =>
  [
    "default-src 'none'",
    `style-src 'sha256-${btoa(String.fromCodePoint(...(await digestOf(style))))}'`,
    "script-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    'img-src data:',
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ')

/** What a page says, in each of the two ways to write it down. */
type Written = { readonly text: () => string; readonly html: (setting: Setting) => string }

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

const wantsHtml = (request: Request): boolean =>
  request.headers.get('accept')?.includes('text/html') === true

/** Whether somebody sees the first page by this. The page itself asks for it as well, once a minute. */
const isLook = (request: Request, { pathname, searchParams }: URL): boolean =>
  pathname === '/' && !searchParams.has('find') && request.headers.get('reflex-peeks') === null

/** The page that somebody came from, with what they had asked of it. */
const cameFrom = (request: Request, url: URL): string => {
  const from = URL.parse(request.headers.get('referer') ?? '')
  if (from?.origin !== url.origin) return '/'
  return `${ADDRESS.test(from.pathname) ? from.pathname : '/'}${from.search}`
}

const whyOf = (error: unknown): string =>
  error instanceof Error ? `${error.stack}` : String(error)

/** The way in to a Reflex, for products, for their makers and for agents. */
export const Door = {
  of: ({ atHome, key, now, zone, list, isListed, enlist, product, files, note }: Inside) => {
    const bounds = boundsOf(styleWith(files.paths))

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

    /** What every product says, or null of one that does not answer: then the page is still there. */
    const askAll = async <Said>(
      ask: (inside: ProductInside, name: string) => Promise<Said>,
    ): Promise<readonly { readonly name: string; readonly said: Said | null }[]> =>
      Promise.all(
        (await list()).map(async (name) => {
          try {
            return { name, said: await ask(product(name), name) }
          } catch (error) {
            const why = whyOf(error)
            note({ level: 'error', what: 'a product did not answer', product: name, why })
            return { name, said: null }
          }
        }),
      )

    const foundBy = async (asked: string, clock: Clock): Promise<Written> => {
      const answers = await askAll((one, name) => one.find(FindPage.within(name, asked)))
      const page = FindPage.of(
        asked,
        answers.map(({ name, said }) => ({ product: name, found: said })),
        clock,
      )
      return {
        text: () => PageText.ofFound(page),
        html: (setting) => PageHtml.ofFound(page, setting),
      }
    }

    /** A page for whoever asks for one, or its text, once what was asked of it is understood. */
    const inBothWays = async (
      request: Request,
      url: URL,
      write: (since: number, clock: Clock, find: string | null) => Promise<Written | null>,
    ): Promise<Response> => {
      if (!(await isMaker(request))) return keyless()

      const { searchParams, protocol } = url
      const [at, cookies] = [now(), request.headers.get('cookie')]
      const question = PageQuestion.of(searchParams, {
        now: at,
        zone,
        since: Looked.since(cookies, at),
      })
      if ('refused' in question) return say(400, question.refused)

      const written = await write(
        question.read.since,
        Clock.at(at, question.read.zone),
        question.read.find,
      )
      if (written === null) return nothingHere()
      if (question.read.asText || !wantsHtml(request))
        return say(200, written.text(), { 'content-type': MARKDOWN, vary: 'accept' })

      const asked = Object.fromEntries(searchParams)
      return say(200, written.html({ files: files.paths, asked }), {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': await bounds,
        vary: 'accept',
        ...(isLook(request, url) && {
          'set-cookie': Looked.now(cookies, at, protocol === 'https:'),
        }),
      })
    }

    const firstPage = (request: Request, url: URL): Promise<Response> =>
      inBothWays(request, url, async (since, clock, find) => {
        if (find !== null) return foundBy(find, clock)

        const answers = await askAll((one) => one.news(since))
        const page = FirstPage.of(
          answers.map(({ name, said }) => ({ product: name, news: said })),
          since,
          clock,
        )
        return { text: () => PageText.of(page), html: (setting) => PageHtml.of(page, setting) }
      })

    const fact = (name: string, at: FactAt, request: Request, url: URL): Promise<Response> =>
      inBothWays(request, url, async (_, clock) => {
        const found = await (await listed(name))?.fact(at)
        if (!found) return null

        const page = FactPage.of(name, found, clock)
        return {
          text: () => PageText.ofFact(page),
          html: (setting) => PageHtml.ofFact(page, setting),
        }
      })

    const problem = (name: string, number: number, request: Request, url: URL): Promise<Response> =>
      inBothWays(request, url, async (_, clock) => {
        const found = await (await listed(name))?.problem(number)
        if (!found) return null

        const page = ProblemPage.of(name, found, clock)
        return {
          text: () => PageText.ofProblem(page),
          html: (setting) => PageHtml.ofProblem(page, setting),
        }
      })

    const file = (path: string): Response => {
      const found = files.at(path)
      if (found === null) return nothingHere()

      // Its address changes with it, so whoever has it never has to ask again.
      const headers = {
        'content-type': found.type,
        'cache-control': 'public, max-age=31536000, immutable',
      }
      return new Response(found.bytes, { headers: { ...GUARDS, ...headers } })
    }

    const decision = async (
      name: string,
      about: Decided['about'],
      request: Request,
      url: URL,
    ): Promise<Response> => {
      if (!(await isMaker(request))) return keyless()

      const words = await wordsOf(request, MOST_OF_A_DECISION)
      if (words === null) return tooLong(MOST_OF_A_DECISION)

      const question = Decision.read(about, words)
      if ('refused' in question) return say(400, question.refused)

      const decided = question.read
      const outcome = await (await listed(name))?.decide(decided)
      if (!outcome) return say(404, 'There is no such product here.')

      const what = `a person decided: ${decided.does}`
      if ('refused' in outcome) {
        note({ level: 'warn', what, product: name, why: outcome.refused })
        return say(409, `Nothing changed: ${outcome.refused}.`)
      }
      note({ level: 'info', what, product: name })
      const follows = Choice.follows(decided)
      return wantsHtml(request)
        ? say(303, follows, { location: cameFrom(request, url) })
        : say(200, follows)
    }

    const logs = async (name: string, { searchParams }: URL): Promise<Response> => {
      const question: Reading<LogQuestion> = LogText.question(searchParams)
      if ('refused' in question) return say(400, question.refused)

      const page = await (await listed(name))?.logs(question.read)
      return page
        ? say(200, LogText.of(page, searchParams))
        : say(404, 'There is no such product here.')
    }

    const productPage = (name: string, request: Request, url: URL): Promise<Response> =>
      inBothWays(request, url, async (_, clock) => {
        const found = await (await listed(name))?.whole()
        if (!found) return null

        const page = ProductPage.of(name, found, clock)
        return {
          text: () => PageText.ofProduct(page),
          html: (setting) => PageHtml.ofProduct(page, setting),
        }
      })

    const ofProduct = async (name: string, request: Request, url: URL): Promise<Response> => {
      if (request.method === 'GET') return productPage(name, request, url)
      if (request.method === 'POST') return message(name, request)
      if (request.method === 'PUT') return vocabulary(name, request)
      return say(405, 'A product takes a message or a vocabulary.', { allow: 'GET, POST, PUT' })
    }

    /** What lies behind the name of a product: its logs, its problems, and trust in its repairs. */
    const inProduct = async (
      name: string,
      within: string,
      request: Request,
      url: URL,
    ): Promise<Response> => {
      if (within === 'logs') {
        return atHome && request.method === 'GET' ? logs(name, url) : nothingHere()
      }
      const about = aboutIn(within)
      if (about === null) return nothingHere()
      if (request.method === 'POST') return decision(name, about, request, url)
      if (request.method !== 'GET' || about === 'trust') {
        return say(405, 'This takes what a person decides.', { allow: 'POST' })
      }
      return typeof about === 'number'
        ? problem(name, about, request, url)
        : fact(name, about, request, url)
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
      if (url.pathname.startsWith('/_/') && request.method === 'GET') return file(url.pathname)

      const { name, within } = ADDRESS.exec(url.pathname)?.groups ?? {}
      if (name === undefined) return nothingHere()
      return within === undefined
        ? ofProduct(name, request, url)
        : inProduct(name, within, request, url)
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
