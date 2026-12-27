import {
  Clock,
  FactPage,
  FindPage,
  FirstPage,
  PageText,
  ProblemPage,
  ProjectPage,
  QueuePage,
} from '@reflex/handover'
import type { FactAt } from '@reflex/ledger'
import { PageHtml, type Setting } from '@reflex/page'
import type { Noted } from '@reflex/strangers'
import type { Reached } from './address.ts'
import { reachedBy, reaching, type Asked } from './asked.ts'
import { Looked } from './looked.ts'
import { PageQuestion } from './page-question.ts'
import type { ProjectInside } from './project-inside.ts'
import { ReaderZone } from './reader-zone.ts'
import { noProject, nothingHere, say, wantsHtml, whyOf } from './say.ts'

const MARKDOWN = 'text/markdown; charset=utf-8'

/** What a page asks for by itself: its typefaces and its script. */
export type PageFiles = {
  readonly paths: Setting['files']
  readonly at: (
    path: string,
  ) => { readonly type: string; readonly bytes: Uint8Array<ArrayBuffer> } | null
}

/** What a page says, in each of the two ways to write it down. */
type Written = { readonly text: () => string; readonly html: (setting: Setting) => string }

/**
 * Whether somebody sees the first page by this. The page itself asks for it as well, once a minute, and
 * a frame may stand open in a corner all day.
 */
const isLook = ({ headers }: Request, { pathname, searchParams }: URL): boolean =>
  pathname === '/' &&
  !searchParams.has('find') &&
  headers.get('reflex-peeks') === null &&
  headers.get('sec-fetch-dest') !== 'iframe'

type Behind = {
  readonly files: Setting['files']
  /** What a page may do. */
  readonly bounds: Promise<string>
  readonly project: (object: string) => ProjectInside
  readonly now: () => number
  /** The time zone of whoever reads, when they name none. */
  readonly zone: string
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly note: (noted: Noted) => void
}

/** All that is read here, as a page for a person and as a text for anybody else. */
export const Pages = {
  of: ({ files, bounds, project, now, zone, keyless, note }: Behind) => {
    const reach = reaching(project)

    /** What each of these projects says, or null of one that does not answer: then the page is still there. */
    const askAll = <Said>(
      reached: readonly Reached[],
      ask: (inside: ProjectInside, name: string) => Promise<Said>,
    ): Promise<readonly { readonly name: string; readonly said: Said | null }[]> =>
      Promise.all(
        reached.map(async ({ name, object }) => {
          try {
            return { name, said: await ask(project(object), name) }
          } catch (error) {
            const why = whyOf(error)
            note({ level: 'error', what: 'a project did not answer', project: name, why })
            return { name, said: null }
          }
        }),
      )

    const foundBy = async (
      words: string,
      reached: readonly Reached[],
      clock: Clock,
    ): Promise<Written> => {
      const answers = await askAll(reached, (one, name) => one.find(FindPage.within(name, words)))
      const page = FindPage.of(
        words,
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
        files,
        asked: Object.fromEntries(searchParams),
        zone: question.read.zone,
        signedInAs: asked.maker.by === 'person' ? asked.maker.person.name : undefined,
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
        const reached = reachedBy(asked)
        if (find !== null) return foundBy(find, reached, clock)

        const answers = await askAll(reached, (one) => one.news(since))
        const page = FirstPage.of(
          answers.map(({ name, said }) => ({ project: name, news: said })),
          since,
          clock,
        )
        return { text: () => PageText.of(page), html: (setting) => PageHtml.of(page, setting) }
      })

    const fact = (name: string, at: FactAt, asked: Asked): Promise<Response> =>
      inBothWays(asked, async (_, clock) => {
        const found = await reach(name, asked)?.fact(at)
        if (!found) return null

        const page = FactPage.of(name, found, clock)
        return {
          text: () => PageText.ofFact(page),
          html: (setting) => PageHtml.ofFact(page, setting),
        }
      })

    const problem = (name: string, number: number, asked: Asked): Promise<Response> =>
      inBothWays(asked, async (_, clock) => {
        const found = await reach(name, asked)?.problem(number)
        if (!found) return null

        const page = ProblemPage.of(name, found, clock)
        return {
          text: () => PageText.ofProblem(page),
          html: (setting) => PageHtml.ofProblem(page, setting),
        }
      })

    /** What is open in one project, or in all of them. */
    const queue = async (asked: Asked, only: string | null): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)
      const reached = reachedBy(asked).filter(({ name }) => only === null || name === only)
      if (only !== null && reached.length === 0) return noProject()

      const answers = await askAll(reached, (one) => one.queue())
      const told = answers.map(({ name, said }) => ({ project: name, queue: said }))
      const page = QueuePage.of(told, Clock.at(now(), zone))
      const status = page.free.tasks.length > 0 ? 200 : 202
      return say(status, PageText.ofQueue(page), { 'content-type': MARKDOWN })
    }

    const projectPage = (name: string, asked: Asked): Promise<Response> =>
      inBothWays(asked, async (_, clock) => {
        const found = await reach(name, asked)?.whole()
        if (!found) return null

        const page = ProjectPage.of(name, found, clock)
        return {
          text: () => PageText.ofProject(page),
          html: (setting) => PageHtml.ofProject(page, setting),
        }
      })

    return { first: firstPage, project: projectPage, problem, fact, queue }
  },
} as const
