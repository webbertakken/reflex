import {
  AccountPage,
  Clock,
  EndedAccount,
  ErrorsPage,
  FactPage,
  LinesTime,
  FindPage,
  FirstPage,
  HappenedEventPage,
  HappenedEverywherePage,
  HappenedGroupPage,
  HappenedPage,
  PageText,
  ProblemPage,
  ProjectPage,
  QueuePage,
  type CameOf,
} from '@reflex/handover'
import { FactAt } from '@reflex/ledger'
import { PageHtml, type Setting } from '@reflex/page'
import type { Noted } from '@reflex/strangers'
import type { AccountsInside } from './accounts-inside.ts'
import { Address, type Reached } from './address.ts'
import { accountsOf, reachedBy, reaching, type Asked } from './asked.ts'
import { LinesQuestion } from './lines-question.ts'
import { Looked } from './looked.ts'
import { PageQuestion, type Question } from './page-question.ts'
import type { ProjectInside } from './project-inside.ts'
import { ReaderZone } from './reader-zone.ts'
import { noProject, nothingHere, say, wantsHtml, whyOf } from './say.ts'
import type { Maker } from './way-in.ts'

const MARKDOWN = 'text/markdown; charset=utf-8'
const JSON_TYPE = 'application/json'

/** What a page asks for by itself: its typefaces and its script. */
export type PageFiles = {
  readonly paths: Setting['files']
  readonly at: (
    path: string,
  ) => { readonly type: string; readonly bytes: Uint8Array<ArrayBuffer> } | null
}

/** Whether this is asked of a page as such, and not of what it is about. */
const isOfPage = ([key]: readonly [string, string]): boolean => key === 'as' || key === 'zone'

/** What a page says, in each of the two ways to write it down. */
type Written = {
  readonly text: () => string
  readonly html: (setting: Setting) => string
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

/** What happens in a project, and behind it one group of its events by name, or an event by its words. */
const HAPPENED = /^happened(?:\/(?<at>.+))?$/

type Behind = {
  readonly files: Setting['files']
  /** What a page may do. */
  readonly bounds: Promise<string>
  readonly project: (object: string) => ProjectInside
  readonly accounts: AccountsInside
  /** Whether whoever asks may open an account of their own. */
  readonly mayOpen: (maker: Maker) => boolean
  readonly now: () => number
  /** The time zone of whoever reads, when they name none. */
  readonly zone: string
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly note: (noted: Noted) => void
}

/** All that is read here, as a page for a person and as a text for anybody else. */
export const Pages = {
  of: ({ files, bounds, project, accounts, mayOpen, now, zone, keyless, note }: Behind) => {
    const reach = reaching(project)

    /** What each of these projects says, or null of one that does not answer: then the page is still there. */
    const askAll = <Said>(
      reached: readonly Reached[],
      ask: (inside: ProjectInside, name: string) => Promise<Said>,
    ): Promise<
      readonly { readonly name: string; readonly most: number; readonly said: Said | null }[]
    > =>
      Promise.all(
        reached.map(async ({ name, object, most }) => {
          try {
            return { name, most, said: await ask(project(object), name) }
          } catch (error) {
            const why = whyOf(error)
            note({ level: 'error', what: 'a project did not answer', project: name, why })
            return { name, most, said: null }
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
      write: (question: Question, clock: Clock) => Promise<Written | null>,
      status = 200,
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

      const written = await write(question.read, Clock.at(at, question.read.zone))
      if (written === null) return nothingHere()
      if (question.read.asText || !wantsHtml(request))
        return say(status, written.text(), { 'content-type': MARKDOWN, vary: 'accept' })

      const setting = {
        files,
        asked: Object.fromEntries(searchParams),
        zone: question.read.zone,
        signedInAs: asked.maker.by === 'person' ? asked.maker.person.name : undefined,
        accounts: accountsOf(asked),
        mayOpen: mayOpen(asked.maker),
      }
      return say(status, written.html(setting), {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': await bounds,
        vary: 'accept',
        ...(isLook(request, url) && {
          'set-cookie': Looked.now(cookies, at, protocol === 'https:'),
        }),
      })
    }

    const writtenOf = async (
      name: string,
      { url, maker }: Asked,
      cameOf: CameOf | null,
      clock: Clock,
    ): Promise<Written> => {
      const whole = await accounts.whole(name, now())
      if (whole.gone !== null) {
        const ended = EndedAccount.of(whole, whole.gone, clock)
        return {
          text: () => PageText.ofEnded(ended),
          html: (setting) => PageHtml.ofEnded(ended, cameOf, setting),
        }
      }

      const reached = Address.reached([
        { ...whole, projects: whole.projects.filter(({ gone }) => gone === null) },
      ])
      const answers = await askAll(reached, (one) => one.uses())
      const page = AccountPage.of(
        whole,
        answers.map(({ name: whose, said }) => ({ project: whose, uses: said })),
        {
          origin: url.origin,
          reader: maker?.by === 'person' ? maker.person.number : null,
          clock,
        },
      )
      return {
        text: () => PageText.ofAccount(page),
        html: (setting) => PageHtml.ofAccount(page, cameOf, setting),
      }
    }

    /** An account, with what came of what somebody just did there. */
    const account = (name: string, asked: Asked, cameOf: CameOf | null = null): Promise<Response> =>
      inBothWays(
        asked,
        async (_, clock) => writtenOf(name, asked, cameOf, clock),
        cameOf !== null && 'refused' in cameOf ? 409 : 200,
      )

    const firstPage = (asked: Asked): Promise<Response> =>
      inBothWays(asked, async ({ since, find }, clock) => {
        const reached = reachedBy(asked)
        if (find !== null) return foundBy(find, reached, clock)

        const [own] = accountsOf(asked)
        if (reached.length === 0 && own !== undefined) {
          return writtenOf(own, asked, null, clock)
        }

        const answers = await askAll(reached, (one) => one.news(since))
        const page = FirstPage.of(
          answers.map(({ name, most, said }) => ({ project: name, most, news: said })),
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
      return asked.request.headers.get('accept') === JSON_TYPE
        ? say(status, JSON.stringify(page.toTake), { 'content-type': JSON_TYPE })
        : say(status, PageText.ofQueue(page), { 'content-type': MARKDOWN })
    }

    const projectPage = (name: string, asked: Asked): Promise<Response> =>
      inBothWays(asked, async (_, clock) => {
        const inside = reach(name, asked)
        const [found, there] = await Promise.all([inside?.whole(), inside?.happenedThere()])
        if (!found || !there) return null

        const page = ProjectPage.of(name, found, there, clock)
        return {
          text: () => PageText.ofProject(page),
          html: (setting) => PageHtml.ofProject(page, setting),
        }
      })

    /** What goes wrong in a project, by its log lines. Its address says more than that of any other page. */
    const errors = (name: string, asked: Asked): Promise<Response> => {
      const all = [...asked.url.searchParams]
      const query = all.filter((one) => !isOfPage(one))
      const reading = LinesQuestion.read(new URLSearchParams(query))
      if ('refused' in reading) return Promise.resolve(say(400, reading.refused))

      const url = new URL(asked.url)
      url.search = new URLSearchParams(all.filter(isOfPage)).toString()
      return inBothWays({ ...asked, url }, async (_, clock) => {
        const { levels, from, notFrom, words, order, withAll } = reading.read
        const time = LinesTime.of(reading.read, clock.now)
        const chosen = { levels: levels.length === 0 ? ErrorsPage.usual : levels, from, notFrom }
        const wanted = { words, order, withAll, most: ErrorsPage.most }
        const { since, stretch, many } = time
        const found = await reach(name, asked)?.errors(chosen, { since, stretch, many }, wanted)
        if (!found) return null

        const page = ErrorsPage.of(name, reading.read, found, time, query, clock)
        return {
          text: () => ErrorsPage.text(page),
          html: (setting) => PageHtml.ofErrors(page, setting),
        }
      })
    }

    /** What happens in a project, in one group of its events, or how often one of them does. */
    const happened = (name: string, asked: Asked, at: string | null): Promise<Response> =>
      inBothWays(asked, async ({ days }, clock) => {
        const words = at === null ? [] : FactAt.words(at)
        if (words === null) return null
        const found = await reach(name, asked)?.happenedThere()
        if (!found) return null

        const [first, ...others] = words
        if (first === undefined) {
          const page = HappenedPage.of(name, found, days, clock.now)
          return {
            text: () => PageText.ofHappened(page),
            html: (setting) => PageHtml.ofHappened(page, setting),
          }
        }
        if (others.length > 0) {
          const page = HappenedEventPage.of(name, found, words, days, clock.now)
          return (
            page && {
              text: () => PageText.ofHappenedEvent(page),
              html: (setting) => PageHtml.ofHappenedEvent(page, setting),
            }
          )
        }
        const page = HappenedGroupPage.of(name, found, first, days, clock.now)
        return (
          page && {
            text: () => PageText.ofHappenedGroup(page),
            html: (setting) => PageHtml.ofHappenedGroup(page, setting),
          }
        )
      })

    /** The same with every event by how much it changed, which an agent reads as it reads the news. */
    const field = (name: string, asked: Asked): Promise<Response> =>
      inBothWays(asked, async ({ days }, clock) => {
        const found = await reach(name, asked)?.happenedThere()
        if (!found) return null

        const page = HappenedPage.of(name, found, days, clock.now)
        return {
          text: () => PageText.ofHappened(page),
          html: (setting) => PageHtml.ofField(page, setting),
        }
      })

    /** What happens in all projects that whoever asks may reach, in one of the two looks. */
    const everywhere =
      (draw: typeof PageHtml.ofHappenedEverywhere) =>
      (asked: Asked): Promise<Response> =>
        inBothWays(asked, async ({ days }, clock) => {
          const answers = await askAll(reachedBy(asked), (one) => one.happenedThere())
          const page = HappenedEverywherePage.of(
            answers.map(({ name, said }) => ({ project: name, there: said })),
            days,
            clock.now,
          )
          return {
            text: () => PageText.ofHappenedEverywhere(page),
            html: (setting) => draw(page, setting),
          }
        })

    /** Which look at what happens is there, or null when it is none. */
    const happenedAt = (
      within: string,
    ): ((name: string, asked: Asked) => Promise<Response>) | null => {
      if (within === 'field') return field
      const found = HAPPENED.exec(within)
      return found && ((name, asked) => happened(name, asked, found.groups?.['at'] ?? null))
    }

    return {
      first: firstPage,
      errors,
      account,
      project: projectPage,
      happenedAt,
      everywhere: new Map([
        ['/_/happened', everywhere(PageHtml.ofHappenedEverywhere)],
        ['/_/field', everywhere(PageHtml.ofFieldEverywhere)],
      ]),
      problem,
      fact,
      queue,
    }
  },
} as const
