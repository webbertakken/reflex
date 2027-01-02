import {
  AccountPage,
  Beginning,
  Clock,
  EndedAccount,
  FactPage,
  FindPage,
  FirstMessage,
  FirstPage,
  HappenedEventPage,
  HappenedEverywherePage,
  HappenedGroupPage,
  HappenedPage,
  HappenedTimingPage,
  PageText,
  ProblemPage,
  ProjectPage,
  QueuePage,
  ReportPage,
  ReportsPage,
  ReportText,
  Stretch,
  type CameOf,
  type FindAsked,
} from '@reflex/handover'
import { FactAt, type News } from '@reflex/ledger'
import { PageHtml, type KnownFaces, type Setting } from '@reflex/page'
import type { Noted } from '@reflex/strangers'
import type { AccountsInside } from './accounts-inside.ts'
import { Address, type Reached } from './address.ts'
import { accountsOf, reachedBy, reaching, type Asked } from './asked.ts'
import { DaybookPages } from './daybook-pages.ts'
import { LinesPages } from './lines-pages.ts'
import { Looked } from './looked.ts'
import { MeasuredPages } from './measured-pages.ts'
import { PageQuestion, type Question } from './page-question.ts'
import type { ProjectInside } from './project-inside.ts'
import { ReaderZone } from './reader-zone.ts'
import { StillRenewing, WorkerIsOlder } from './same-code.ts'
import { noProject, nothingHere, say, wantsHtml } from './say.ts'
import type { Maker } from './way-in.ts'
import { whyOf } from './why-of.ts'
import { withNotes } from './with-notes.ts'

const MARKDOWN = 'text/markdown; charset=utf-8'
const JSON_TYPE = 'application/json'

/** What a page asks for by itself: its typefaces and its script. */
export type PageFiles = {
  readonly paths: Setting['files']
  readonly at: (
    path: string,
  ) => { readonly type: string; readonly bytes: Uint8Array<ArrayBuffer> } | null
}

/** What a page says, in each of the two ways to write it down. */
export type Written = {
  readonly text: (faces: KnownFaces) => string
  readonly html: (setting: Setting & { readonly faces: KnownFaces }) => string
}

/** What each of some projects says, or null of one that does not answer: then the page is still there. */
export type AskAll = <Said>(
  reached: readonly Reached[],
  ask: (inside: ProjectInside, name: string) => Promise<Said>,
) => Promise<
  readonly {
    readonly name: string
    readonly most: number
    readonly said: Said | null
    /** Whether it said nothing because its new version is being put in place. */
    readonly isRenewing: boolean
  }[]
>

/** Answers with a page for whoever asks for one, or with its text, once what was asked of it is understood. */
export type InBothWays = (
  asked: Asked,
  write: (question: Question, clock: Clock) => Promise<Written | null>,
  of?: {
    readonly status?: number
    /** Whether it may tell of any project, whatever its address names. */
    readonly isOfAll?: boolean
  },
) => Promise<Response>

/**
 * Whether somebody sees the first page by this. The page itself asks for it as well, once a minute, and
 * a frame may stand open in a corner all day.
 */
const isLook = ({ headers }: Request, { pathname, searchParams }: URL): boolean =>
  pathname === '/' &&
  !searchParams.has('find') &&
  headers.get('reflex-peeks') === null &&
  headers.get('sec-fetch-dest') !== 'iframe'

/** Whether a browser only fetches it, for somebody who may open it next. */
const isAhead = ({ headers }: Request): boolean => headers.get('sec-purpose') === 'prefetch'

/** What happens in a project, and behind it one group of its events by name, or an event by its words. */
const HAPPENED = /^happened(?:\/(?<at>.+))?$/

/** Whether a page at this path names a project: that of all of them, of its account, or of anything within it. */
const isAbout =
  (path: string) =>
  (name: string): boolean =>
    path === '/' ||
    path.startsWith('/_/') ||
    `/${name}/`.startsWith(`${path}/`) ||
    path.startsWith(`/${name}/`)

/** From how many milliseconds on it is written down that a project took them: pages.md, "How fast". */
const SLOW = 500

type Behind = {
  readonly files: Setting['files']
  /** What a page may do. */
  readonly bounds: () => Promise<string>
  /** Whether this Reflex keeps log lines. */
  readonly keepsLines: boolean
  /** One of several is waited for no longer than the others can wait. */
  readonly project: (object: string, isOneOfSeveral?: boolean) => ProjectInside
  readonly accounts: AccountsInside
  /** Whether whoever asks may open an account of their own. */
  readonly mayOpen: (maker: Maker) => boolean
  readonly now: () => number
  /** The time zone of whoever reads, when they name none. */
  readonly zone: string
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly note: (noted: Noted) => void
}

/** What a project waits for that never told anything by itself. */
const awaited = (
  { name, since }: Reached,
  { onlyChecked, hasNotes }: Pick<News, 'onlyChecked' | 'hasNotes'>,
  { url, maker }: Asked,
  clock: Clock,
): Written => {
  const account = maker?.by === 'home' ? null : name.replace(/\/.*/, '')
  const page = Beginning.awaits(
    { origin: url.origin, account, clock },
    { project: name, since, onlyChecked },
  )
  return {
    text: () =>
      [
        PageText.ofAwaited(page),
        ...(hasNotes ? [`- daybook: reflex show ${name}/days\n`] : []),
      ].join('\n'),
    html: (setting) =>
      PageHtml.ofAwaited(name, page, {
        ...setting,
        daybook: hasNotes ? `/${name}/days` : undefined,
      }),
  }
}

/** All that is read here, as a page for a person and as a text for anybody else. */
export const Pages = {
  of: ({
    files,
    bounds,
    project,
    accounts,
    mayOpen,
    keepsLines,
    now,
    zone,
    keyless,
    note,
  }: Behind) => {
    const reach = reaching(project)

    const beside = withNotes(reach)

    const askAll: AskAll = async (reached, ask) => {
      const answers = await Promise.all(
        reached.map(async ({ name, object, most }) => {
          const began = now()
          try {
            const said = await ask(project(object, reached.length > 1), name)
            const took = now() - began
            if (took > SLOW) {
              note({
                level: 'warn',
                what: 'a project answered slowly',
                project: name,
                why: `${took} ms`,
              })
            }
            return { name, most, said, isRenewing: false }
          } catch (error) {
            if (error instanceof WorkerIsOlder) throw error
            if (error instanceof StillRenewing) return { name, most, said: null, isRenewing: true }
            const why = whyOf(error)
            note({ level: 'error', what: 'a project did not answer', project: name, why })
            return { name, most, said: null, isRenewing: false }
          }
        }),
      )
      // With nothing to show, whoever asks is told to come back in a moment.
      if (answers.length > 0 && answers.every(({ isRenewing }) => isRenewing))
        throw new StillRenewing('every project is being renewed')
      return answers
    }

    /** What people know those projects by that a page tells of. */
    const facesFor = async (asked: Asked, isOfAll: boolean): Promise<KnownFaces> => {
      const about = isAbout(asked.url.pathname)
      const told = await Promise.all(
        reachedBy(asked)
          .filter(({ name }) => isOfAll || about(name))
          .map(async ({ name, object }) => {
            try {
              return [name, await project(object).face()] as const
            } catch (error) {
              const what = 'a project did not say what it is called'
              note({ level: 'warn', what, project: name, why: whyOf(error) })
              return [name, null] as const
            }
          }),
      )
      return new Map(told.flatMap(([name, face]) => (face === null ? [] : [[name, face] as const])))
    }

    const foundBy = async (
      asked: FindAsked,
      reached: readonly Reached[],
      clock: Clock,
    ): Promise<Written> => {
      const answers = await askAll(reached, (one, name) =>
        one.find(FindPage.within(name, asked.words), FindPage.mostOf(asked)),
      )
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

    const inBothWays: InBothWays = async (asked, write, { status = 200, isOfAll = false } = {}) => {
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

      const [written, faces] = await Promise.all([
        write(question.read, Clock.at(at, question.read.zone)),
        facesFor(asked, isOfAll),
      ])
      if (written === null) return nothingHere()
      if (question.read.asText || !wantsHtml(request))
        return say(status, written.text(faces), { 'content-type': MARKDOWN, vary: 'accept' })

      const [isLooked, isOnlyFetched] = [isLook(request, url), isAhead(request)]
      const setting = {
        files,
        asked: Object.fromEntries(searchParams),
        zone: question.read.zone,
        at,
        tellsLook: isLooked && isOnlyFetched,
        signedInAs: asked.maker.by === 'person' ? asked.maker.person.name : undefined,
        accounts: accountsOf(asked),
        mayOpen: mayOpen(asked.maker),
        hasLines: keepsLines,
        faces,
      }
      return say(status, written.html(setting), {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': await bounds(),
        vary: 'accept',
        ...(isLooked &&
          !isOnlyFetched && {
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
      inBothWays(asked, async (_, clock) => writtenOf(name, asked, cameOf, clock), {
        status: cameOf !== null && 'refused' in cameOf ? 409 : 200,
      })

    /** What a page tells that was fetched ahead, once somebody sees it: when that was written. */
    const look = async (asked: Asked, written: string): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)
      const at = /^\d{1,15}$/.test(written) ? Number(written) : Infinity
      if (at > now()) return say(400, 'A look is at a page that was written already.')

      const cookies = asked.request.headers.get('cookie')
      if (Looked.isAfter(cookies, at, now())) return say(204, '')
      return say(204, '', {
        'set-cookie': Looked.now(cookies, at, asked.url.protocol === 'https:'),
      })
    }

    const firstPage = (asked: Asked): Promise<Response> => {
      const looked = asked.request.headers.get('reflex-looked')
      if (looked !== null) return look(asked, looked)

      return inBothWays(asked, async ({ since, find }, clock) => {
        const reached = reachedBy(asked)
        if (find !== null) return foundBy(find, reached, clock)

        const [own] = accountsOf(asked)
        if (reached.length === 0 && own !== undefined) {
          return writtenOf(own, asked, null, clock)
        }

        const answers = await askAll(reached, (one) => one.news(since))
        const page = FirstPage.of(
          answers.map(({ name, most, said, isRenewing }) => ({
            project: name,
            most,
            news: said,
            isRenewing,
          })),
          since,
          clock,
          asked.maker?.by === 'home' ? asked.url.origin : null,
        )
        return {
          text: (faces) => PageText.of(page, faces),
          html: (setting) => PageHtml.of(page, setting),
        }
      })
    }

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

    /** What somebody reported. */
    const report = (name: string, number: number, asked: Asked): Promise<Response> =>
      inBothWays(asked, async (_, clock) => {
        const found = (await reach(name, asked)?.report(number)) ?? null
        return (
          found &&
          beside(
            { name, asked, clock },
            { is: 'report', number },
            {
              text: () => ReportText.of(name, found, clock),
              html: (setting) => PageHtml.ofReport(ReportPage.of(name, found, clock), setting),
            },
          )
        )
      })

    /** All that people reported, or what has some words. */
    const reports = (name: string, asked: Asked): Promise<Response> =>
      inBothWays(asked, async ({ find }, clock) => {
        const before = Number(asked.url.searchParams.get('before')) || null
        const words = find?.words ?? ''
        const found = await reach(name, asked)?.reports(ReportsPage.asked(words, before))
        if (!found) return null

        const page = ReportsPage.of(name, found, words, clock)
        return {
          text: () => ReportsPage.text(page),
          html: (setting) => PageHtml.ofReports(page, setting),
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
        const its = reachedBy(asked).find((one) => one.name === name)
        if (its === undefined) return null
        const inside = project(its.object)
        // It says the one before the other, and the page is begun while it still works out the other.
        const [begun, whole] = await Promise.all([
          inside.whatHappened().then((there) => there && ProjectPage.begun(name, there, clock)),
          inside.whole(),
        ])
        if (begun === null || whole === null) return null
        if (FirstMessage.isAwaited(whole.news)) return awaited(its, whole.news, asked, clock)

        const page = begun(whole)
        return {
          text: () => PageText.ofProject(page),
          html: (setting) => PageHtml.ofProject(page, setting),
        }
      })

    /** What happens in a project, in one group of its events, how long something takes, or how often one of them comes. */
    const happened = (name: string, asked: Asked, at: string | null): Promise<Response> =>
      inBothWays(asked, async ({ days }, clock) => {
        const words = at === null ? [] : FactAt.words(at)
        if (words === null) return null
        const found = await reach(name, asked)?.happenedThere(days === 365)
        if (!found) return null
        const span = days ?? Stretch.atFirst(found.began, clock)

        const [first, ...others] = words
        if (first === undefined) {
          const page = HappenedPage.of(name, found, span, clock)
          return {
            text: () => PageText.ofHappened(page),
            html: (setting) => PageHtml.ofHappened(page, setting),
          }
        }
        if (others.length > 0) {
          const page = HappenedEventPage.of(name, found, words, span, clock)
          return (
            page &&
            beside(
              { name, asked, clock },
              { is: 'event', words },
              {
                text: () => PageText.ofHappenedEvent(page),
                html: (setting) => PageHtml.ofHappenedEvent(page, setting),
              },
            )
          )
        }
        const group = HappenedGroupPage.of(name, found, first, span, clock)
        if (group !== null) {
          return {
            text: () => PageText.ofHappenedGroup(group),
            html: (setting) => PageHtml.ofHappenedGroup(group, setting),
          }
        }
        const timing = HappenedTimingPage.of(name, found, first, span, clock)
        return (
          timing && {
            text: () => PageText.ofHappenedTiming(timing),
            html: (setting) => PageHtml.ofHappenedTiming(timing, setting),
          }
        )
      })

    /** The same with every event by how much it changed, which an agent reads as it reads the news. */
    const field = (name: string, asked: Asked): Promise<Response> =>
      inBothWays(asked, async ({ days }, clock) => {
        const found = await reach(name, asked)?.happenedThere(days === 365)
        if (!found) return null
        const span = days ?? Stretch.atFirst(found.began, clock)

        const page = HappenedPage.of(name, found, span, clock)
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
          const answers = await askAll(reachedBy(asked), (one) => one.happenedThere(days === 365))
          const page = HappenedEverywherePage.of(
            answers
              .filter(({ said }) => said?.hasOnlyNotes !== true)
              .map(({ name, said }) => ({ project: name, there: said })),
            days ?? 1,
            clock,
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
      inBothWays,
      ofLines: LinesPages.of({ reach, askAll, inBothWays }),
      first: firstPage,
      account,
      project: projectPage,
      happenedAt,
      measuredAt: MeasuredPages.of({ reach, inBothWays, withNotes: beside }),
      daybook: DaybookPages.of({ reach, askAll, inBothWays }),
      everywhere: new Map([
        ['/_/happened', everywhere(PageHtml.ofHappenedEverywhere)],
        ['/_/field', everywhere(PageHtml.ofFieldEverywhere)],
      ]),
      problem,
      report,
      reports,
      fact,
      queue,
    }
  },
} as const
