import {
  Choice,
  Clock,
  FactPage,
  FindPage,
  FirstPage,
  ForAgent,
  PageText,
  ProblemPage,
  ProjectPage,
  QueuePage,
  Wording,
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
  type ProjectWhole,
  type Queue,
  type Refused,
} from '@reflex/ledger'
import { PageHtml, styleOfProblem, styleWith, type Setting } from '@reflex/page'
import { Version } from '@reflex/problems'
import type { Reading } from '@reflex/reading'
import { PackedSpot, SourceMap, type Block } from '@reflex/spots'
import { sentText, type Noted, type Strangers } from '@reflex/strangers'
import type { ActOfAgent, Task } from '@reflex/tasks'
import { AgentAct } from './agent-act.ts'
import { Decision } from './decision.ts'
import { LogText } from './log-text.ts'
import { Looked } from './looked.ts'
import { OWN_NAMES } from './own-names.ts'
import { PageQuestion } from './page-question.ts'
import { ReaderZone } from './reader-zone.ts'
import { GUARDS, say, wantsHtml } from './say.ts'
import { addressOf, shows, WayIn, type Maker, type SignIn } from './way-in.ts'

const KILOBYTE = 1024

/** How many bytes there may be of each: docs/specs/009-sending/messages.md, "What is refused". */
const MOST = 64 * KILOBYTE
const MOST_WITH_LOGS = 1024 * KILOBYTE
const MOST_OF_A_VOCABULARY = 1024 * KILOBYTE
const MOST_OF_A_MAP = 8 * 1024 * KILOBYTE
const MOST_OF_A_DECISION = KILOBYTE
const MOST_OF_AN_ACT = 32 * KILOBYTE

/** What a task is about: a problem by its number, or the fact at which somebody asked why. */
export type AboutTask = number | FactAt

/** What the door asks of a project. The answer is null for as long as that has no vocabulary. */
export type ProjectInside = {
  readonly publish: (text: string) => Promise<{ readonly published: true } | Refused>
  readonly take: (text: string) => Promise<Counted | Refused | null>
  readonly keepMap: (
    version: string,
    file: string,
    blocks: readonly Block[],
  ) => Promise<{ readonly kept: true } | null>
  readonly logs: (asked: LogQuestion) => Promise<LogPage | null>
  readonly news: (since: number) => Promise<News | null>
  readonly fact: (fact: FactAt) => Promise<FactNow | null>
  readonly find: (words: readonly string[]) => Promise<FoundHere | null>
  readonly whole: () => Promise<ProjectWhole | null>
  readonly problem: (number: number) => Promise<ProblemWhole | null>
  readonly decide: (decided: Decided) => Promise<Done | Refused | null>
  readonly queue: () => Promise<Queue | null>
  readonly act: (
    about: AboutTask,
    act: ActOfAgent,
  ) => Promise<{ readonly task: Task } | Refused | null>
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
  /** How a person gets in, or null where only the key opens anything. */
  readonly signIn: SignIn | null
  /** What a site shows that passes messages on. It may send as many as it has, and no more than that. */
  readonly siteKey: string | null
  /** Counts what comes without a key. */
  readonly strangers: Strangers
  /** Counts the sessions that are shown and are none. */
  readonly guessers: Strangers
  /** The origins of the software that may show a page in a frame. */
  readonly framedBy: readonly string[]
  readonly now: () => number
  /** The time zone of whoever reads, when they name none. */
  readonly zone: string
  /** The names of all projects, in the order in which they came. */
  readonly list: () => Promise<readonly string[]>
  /** Whether a project is on the list. One that is not is never asked anything, or it would exist. */
  readonly isListed: (name: string) => Promise<boolean>
  readonly enlist: (name: string) => Promise<void>
  readonly project: (name: string) => ProjectInside
  readonly files: PageFiles
  readonly note: (noted: Noted) => void
}

/** What came to the door, and who asks it: null is a stranger. */
type Asked = { readonly request: Request; readonly url: URL; readonly maker: Maker | null }

/** A short and plain name, and what is asked for of the project that has it. */
const ADDRESS = /^\/(?<name>[a-z][\da-z-]{0,39})(?:\/(?<within>.+))?$/

const PROBLEM = /^[1-9]\d{0,14}$/

const aboutTask = (within: string): AboutTask | null =>
  PROBLEM.test(within) ? Number(within) : FactAt.read(within)

/** What a person can decide about, by its address within a project. */
const aboutIn = (within: string): Decided['about'] | null =>
  within === 'trust' ? within : aboutTask(within)

/** What lies behind this within a project is for agents: `queue` itself, and each task on it. */
const QUEUE = /^queue(?:\/(?<task>.+))?$/

/** What lies behind this within a project are source maps, each of a packed file of a version. */
const MAPS = /^maps\/(?<version>[^/]+)\/(?<file>.+)$/

const MARKDOWN = 'text/markdown; charset=utf-8'

/** The digest of a text, as a rule for a page names one. */
const digestOf = async (text: string): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return btoa(String.fromCodePoint(...new Uint8Array(bytes)))
}

/** What the page may do: ask this Reflex alone, show no script or style but its own, and stand in these frames. */
const boundsOf = async (
  styles: readonly string[],
  framedBy: readonly string[],
): Promise<string> => {
  const digests = await Promise.all(styles.map(digestOf))
  return [
    "default-src 'none'",
    `style-src ${digests.map((digest) => `'sha256-${digest}'`).join(' ')}`,
    "script-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    'img-src data:',
    "form-action 'self'",
    "base-uri 'none'",
    `frame-ancestors ${framedBy.length === 0 ? "'none'" : framedBy.join(' ')}`,
  ].join('; ')
}

/** What a page says, in each of the two ways to write it down. */
type Written = { readonly text: () => string; readonly html: (setting: Setting) => string }

const nothingHere = (): Response => say(404, 'There is nothing here.')

const isRead = (): Response => say(405, 'The queue is only read here.', { allow: 'GET' })

const noProject = (): Response => say(404, 'There is no such project here.')

const nothingChanged = ({ refused }: Refused): Response => say(409, `Nothing changed: ${refused}.`)

/** Whether a browser sends this from the page of another site. Whoever is no browser tells no origin. */
const isFromElsewhere = (request: Request, url: URL): boolean => {
  const origin = request.headers.get('origin')
  return origin !== null && origin !== url.origin
}

/**
 * Whether somebody sees the first page by this. The page itself asks for it as well, once a minute, and
 * a frame may stand open in a corner all day.
 */
const isLook = ({ headers }: Request, { pathname, searchParams }: URL): boolean =>
  pathname === '/' &&
  !searchParams.has('find') &&
  headers.get('reflex-peeks') === null &&
  headers.get('sec-fetch-dest') !== 'iframe'

/** The page that somebody came from, with what they had asked of it. */
const cameFrom = (request: Request, url: URL): string => {
  const from = URL.parse(request.headers.get('referer') ?? '')
  if (from?.origin !== url.origin) return '/'
  return `${ADDRESS.test(from.pathname) ? from.pathname : '/'}${from.search}`
}

const whyOf = (error: unknown): string =>
  error instanceof Error ? `${error.stack}` : String(error)

/** The way in to a Reflex, for projects, for their makers and for agents. */
export const Door = {
  of: ({
    atHome,
    key,
    signIn,
    siteKey,
    strangers,
    guessers,
    framedBy,
    now,
    zone,
    list,
    isListed,
    enlist,
    project,
    files,
    note,
  }: Inside) => {
    const bounds = boundsOf([styleWith(files.paths), styleOfProblem], framedBy)

    const listed = async (name: string): Promise<ProjectInside | null> =>
      (await isListed(name)) ? project(name) : null

    const wayIn = WayIn.of({
      atHome,
      key,
      signIn,
      guessers,
      bounds,
      files: files.paths,
      now,
      note,
    })
    const keyless = ({ request, url }: Asked): Promise<Response> => wayIn.refuse(request, url)

    /** Says how many seconds a stranger has to wait, who sent too much within this minute. */
    const waitOf = async ({ request, maker }: Asked): Promise<number> => {
      if (maker !== null || (await shows(request, siteKey))) return 0
      return strangers.waitOf(addressOf(request))
    }

    const tooLong = (most: number): Response => {
      note({ level: 'warn', what: 'more came than there may be' })
      return say(413, `This takes at most ${most / KILOBYTE} KB.`)
    }

    const message = async (name: string, request: Request): Promise<Response> => {
      const most = atHome ? MOST_WITH_LOGS : MOST
      const words = await sentText(request, most)
      if (words === null) return tooLong(most)

      const outcome = await (await listed(name))?.take(words)
      if (!outcome) {
        note({ level: 'warn', what: 'a message came for a project that is not here' })
        return noProject()
      }
      if ('refused' in outcome) {
        note({
          level: 'warn',
          what: 'a message was refused',
          project: name,
          why: outcome.refused,
        })
        return say(400, outcome.refused)
      }
      return say(204, '')
    }

    const vocabulary = async (name: string, asked: Asked): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)

      const words = await sentText(asked.request, MOST_OF_A_VOCABULARY)
      if (words === null) return tooLong(MOST_OF_A_VOCABULARY)

      const outcome = await project(name).publish(words)
      if ('refused' in outcome) return say(400, outcome.refused)

      await enlist(name)
      note({ level: 'info', what: 'a vocabulary was published', project: name })
      return say(204, '')
    }

    const sourceMap = async (
      name: string,
      { version = '', file = '' }: Partial<Record<string, string>>,
      asked: Asked,
    ): Promise<Response> => {
      const { request } = asked
      if (request.method !== 'PUT') {
        return say(405, 'This takes the source map of a file.', { allow: 'PUT' })
      }
      if (asked.maker === null) return keyless(asked)
      if (!Version.isName(version) || !PackedSpot.isFile(file)) {
        return say(
          400,
          'the address has to be maps, a version and a script, such as maps/1.0.4/main.js',
        )
      }

      const words = await sentText(request, MOST_OF_A_MAP)
      if (words === null) return tooLong(MOST_OF_A_MAP)

      const reading = SourceMap.blocks(words)
      if ('refused' in reading) return say(400, reading.refused)

      const kept = await (await listed(name))?.keepMap(version, file, reading.read)
      if (!kept) return noProject()

      note({ level: 'info', what: 'a source map was handed over', project: name })
      return say(204, '')
    }

    /** What every project says, or null of one that does not answer: then the page is still there. */
    const askAll = async <Said>(
      ask: (inside: ProjectInside, name: string) => Promise<Said>,
      names?: readonly string[],
    ): Promise<readonly { readonly name: string; readonly said: Said | null }[]> =>
      Promise.all(
        (names ?? (await list())).map(async (name) => {
          try {
            return { name, said: await ask(project(name), name) }
          } catch (error) {
            const why = whyOf(error)
            note({ level: 'error', what: 'a project did not answer', project: name, why })
            return { name, said: null }
          }
        }),
      )

    const foundBy = async (asked: string, clock: Clock): Promise<Written> => {
      const answers = await askAll((one, name) => one.find(FindPage.within(name, asked)))
      const page = FindPage.of(
        asked,
        answers.map(({ name, said }) => ({ project: name, found: said })),
        clock,
      )
      return {
        text: () => PageText.ofFound(page),
        html: (setting) => PageHtml.ofFound(page, setting),
      }
    }

    /** A page for whoever asks for one, or its text, once what was asked of it is understood. */
    const inBothWays = async (
      asked: Asked,
      write: (since: number, clock: Clock, find: string | null) => Promise<Written | null>,
    ): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)

      const { request, url } = asked
      const { searchParams, protocol } = url
      const [at, cookies] = [now(), request.headers.get('cookie')]
      const question = PageQuestion.of(searchParams, {
        now: at,
        zone: ReaderZone.of(cookies) ?? zone,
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

      const setting = {
        files: files.paths,
        asked: Object.fromEntries(searchParams),
        zone: question.read.zone,
        signedInAs: asked.maker.by === 'person' ? asked.maker.account.name : undefined,
      }
      return say(200, written.html(setting), {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': await bounds,
        vary: 'accept',
        ...(isLook(request, url) && {
          'set-cookie': Looked.now(cookies, at, protocol === 'https:'),
        }),
      })
    }

    const firstPage = (asked: Asked): Promise<Response> =>
      inBothWays(asked, async (since, clock, find) => {
        if (find !== null) return foundBy(find, clock)

        const answers = await askAll((one) => one.news(since))
        const page = FirstPage.of(
          answers.map(({ name, said }) => ({ project: name, news: said })),
          since,
          clock,
        )
        return { text: () => PageText.of(page), html: (setting) => PageHtml.of(page, setting) }
      })

    const fact = (name: string, at: FactAt, asked: Asked): Promise<Response> =>
      inBothWays(asked, async (_, clock) => {
        const found = await (await listed(name))?.fact(at)
        if (!found) return null

        const page = FactPage.of(name, found, clock)
        return {
          text: () => PageText.ofFact(page),
          html: (setting) => PageHtml.ofFact(page, setting),
        }
      })

    const problem = (name: string, number: number, asked: Asked): Promise<Response> =>
      inBothWays(asked, async (_, clock) => {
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
      asked: Asked,
    ): Promise<Response> => {
      const { request, url, maker } = asked
      if (asked.maker === null) return keyless(asked)

      const words = await sentText(request, MOST_OF_A_DECISION)
      if (words === null) return tooLong(MOST_OF_A_DECISION)

      const question = Decision.read(about, words)
      if ('refused' in question) return say(400, question.refused)

      const decided = question.read
      const outcome = await (await listed(name))?.decide(decided)
      if (!outcome) return noProject()

      const what = `a person decided: ${decided.does}`
      if ('refused' in outcome) {
        note({ level: 'warn', what, project: name, why: outcome.refused })
        return nothingChanged(outcome)
      }
      const by = maker?.by === 'person' && { who: maker.account.number }
      note({ level: 'info', what, project: name, ...by })
      const follows = Choice.follows(decided)
      return wantsHtml(request)
        ? say(303, follows, { location: cameFrom(request, url) })
        : say(200, follows)
    }

    /** What an agent does with a task. A person does nothing here, nor an agent anywhere else. */
    const act = async (name: string, within: string, asked: Asked): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)

      const about = aboutTask(within)
      if (about === null) return nothingHere()
      const words = await sentText(asked.request, MOST_OF_AN_ACT)
      if (words === null) return tooLong(MOST_OF_AN_ACT)

      const reading = AgentAct.read(words)
      if ('refused' in reading) return say(400, reading.refused)

      const outcome = await (await listed(name))?.act(about, reading.read)
      if (!outcome) return noProject()

      const what = `an agent said: ${reading.read.does}`
      if ('refused' in outcome) {
        note({ level: 'warn', what, project: name, why: outcome.refused })
        return nothingChanged(outcome)
      }
      note({ level: 'info', what, project: name })
      const stands = Wording.text(ForAgent.stands(`${name}/${within}`, outcome.task))
      return say(ForAgent.isAsking(outcome.task) ? 202 : 200, stands)
    }

    /** What is open in one project, or in all of them. */
    const queue = async (asked: Asked, only: string | null): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)
      if (only !== null && !(await isListed(only))) return noProject()

      const answers = await askAll((one) => one.queue(), only === null ? undefined : [only])
      const told = answers.map(({ name, said }) => ({ project: name, queue: said }))
      const page = QueuePage.of(told, Clock.at(now(), zone))
      const status = page.free.tasks.length > 0 ? 200 : 202
      return say(status, PageText.ofQueue(page), { 'content-type': MARKDOWN })
    }

    const logs = async (name: string, { searchParams }: URL): Promise<Response> => {
      const question: Reading<LogQuestion> = LogText.question(searchParams)
      if ('refused' in question) return say(400, question.refused)

      const page = await (await listed(name))?.logs(question.read)
      return page ? say(200, LogText.of(page, searchParams)) : noProject()
    }

    const projectPage = (name: string, asked: Asked): Promise<Response> =>
      inBothWays(asked, async (_, clock) => {
        const found = await (await listed(name))?.whole()
        if (!found) return null

        const page = ProjectPage.of(name, found, clock)
        return {
          text: () => PageText.ofProject(page),
          html: (setting) => PageHtml.ofProject(page, setting),
        }
      })

    const ofProject = async (name: string, asked: Asked): Promise<Response> => {
      const { request } = asked
      if (request.method === 'GET') return projectPage(name, asked)
      if (request.method === 'POST') return message(name, request)
      if (request.method === 'PUT') return vocabulary(name, asked)
      return say(405, 'A project takes a message or a vocabulary.', { allow: 'GET, POST, PUT' })
    }

    /** What lies behind the name of a project: its logs, its source maps, its queue, its problems, and trust. */
    const inProject = async (name: string, within: string, asked: Asked): Promise<Response> => {
      const { request, url } = asked
      if (within === 'logs') {
        return atHome && request.method === 'GET' ? logs(name, url) : nothingHere()
      }
      const ofMap = MAPS.exec(within)?.groups
      if (ofMap !== undefined) return sourceMap(name, ofMap, asked)

      const onQueue = QUEUE.exec(within)
      if (onQueue !== null) {
        const task = onQueue.groups?.['task']
        if (task === undefined) {
          return request.method === 'GET' ? queue(asked, name) : isRead()
        }
        return request.method === 'POST'
          ? act(name, task, asked)
          : say(405, `This takes what an agent does. Read it at /${name}/${task}.`, {
              allow: 'POST',
            })
      }
      const about = aboutIn(within)
      if (about === null) return nothingHere()
      if (request.method === 'POST') return decision(name, about, asked)
      if (request.method !== 'GET' || about === 'trust') {
        return say(405, 'This takes what a person decides.', { allow: 'POST' })
      }
      return typeof about === 'number' ? problem(name, about, asked) : fact(name, about, asked)
    }

    const answer = async (request: Request): Promise<Response> => {
      const url = new URL(request.url)
      if (atHome && !OWN_NAMES.has(url.hostname)) {
        note({ level: 'warn', what: 'somebody asked by another name than its own' })
        return say(421, 'This Reflex is at home, and answers there alone.')
      }
      const maker = await wayIn.makerOf(request, url)
      const asked = { request, url, maker }
      const wait = await waitOf(asked)
      if (wait > 0) {
        note({ level: 'warn', what: 'a stranger sent more than there may be in a minute' })
        return say(429, `This takes ${strangers.mostAMinute} requests a minute without a key.`, {
          'retry-after': `${wait}`,
        })
      }
      if (request.method !== 'GET' && isFromElsewhere(request, url)) {
        note({ level: 'warn', what: 'a page of another site spoke for a project' })
        return say(403, 'A page of another site may not speak for a project.')
      }

      if (url.pathname === '/' && request.method === 'GET') return firstPage(asked)
      if (url.pathname === '/queue') return request.method === 'GET' ? queue(asked, null) : isRead()
      const signing = await wayIn.answer(request, url, maker)
      if (signing !== null) return signing
      if (url.pathname.startsWith('/_/') && request.method === 'GET') return file(url.pathname)

      const { name, within } = ADDRESS.exec(url.pathname)?.groups ?? {}
      if (name === undefined) return nothingHere()
      return within === undefined ? ofProject(name, asked) : inProject(name, within, asked)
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
