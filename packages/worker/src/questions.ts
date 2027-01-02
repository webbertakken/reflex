import { Choice, ForAgent, Wording, type Decided } from '@reflex/handover'
import { Vocabulary } from '@reflex/messages'
import { sentText } from '@reflex/strangers'
import { AboutIn } from './about-in.ts'
import { AccountDoor, OPENING } from './account-door.ts'
import { Address, type OfProject } from './address.ts'
import { AgentAct } from './agent-act.ts'
import { AnswerPage } from './answer-page.ts'
import { reaching, type Asked, type SentBy } from './asked.ts'
import { cameFrom } from './came-from.ts'
import { Decision } from './decision.ts'
import type { Inside } from './door.ts'
import { handedOver } from './handed-over.ts'
import { KeysShown, shows } from './keys-shown.ts'
import { leaving } from './leaving.ts'
import { Limits, secondsLeftOf } from './limits.ts'
import { LinesDoor } from './lines-door.ts'
import { MapsDoor } from './maps-door.ts'
import { NotesDoor } from './notes-door.ts'
import { NowherePages } from './nowhere-pages.ts'
import { Pages, type PageFiles } from './pages.ts'
import { ReportsDoor } from './reports-door.ts'
import { roundsDoor } from './rounds-door.ts'
import {
  GUARDS,
  lettingGo,
  noProject,
  nothingChanged,
  nothingHere,
  onlyRead,
  say,
  tooLong,
  wantsHtml,
} from './say.ts'
import { TakenAlong } from './taken-along.ts'
import { WayIn, type Maker, type SignedIn } from './way-in.ts'

const KILOBYTE = 1024

/** How many bytes there may be of each: docs/specs/009-sending/messages.md, "What is refused". */
const MOST_OF_A_VOCABULARY = 1024 * KILOBYTE
const MOST_OF_A_DECISION = KILOBYTE
/** 2,000 letters of any script, as a form writes them down. */
const MOST_OF_AN_ANSWER = 32 * KILOBYTE
const MOST_OF_AN_ACT = 32 * KILOBYTE
/** The same with a picture of 1 MB for whoever reported it. */
const MOST_FOR_A_REPORTER = 1536 * KILOBYTE

/** What somebody comes for, and whether a key or a session says who they are. */
type Coming = { readonly isKnown: boolean } & (
  | { readonly is: 'question'; readonly asked: Asked }
  /** Of an account, by whoever runs this Reflex. */
  | { readonly is: 'setting up'; readonly account: string }
)

/** What lies behind this within a project is for agents: `queue` itself, and each task on it. */
const QUEUE = /^queue(?:\/(?<task>.+))?$/

const isRead = (): Response => say(405, 'The queue is only read here.', { allow: 'GET' })

type Behind = Inside & {
  /** What a page may do. */
  readonly bounds: () => Promise<string>
  readonly files: PageFiles
}

/** All that somebody may come for but to tell a message: docs/specs/003-system-architecture/architecture.md, "One Worker". */
export type Questions = ReturnType<typeof Questions.of>

export const Questions = {
  of: (inside: Behind) => {
    const { atHome, keepsLines, key, signIn, accounts, exports, bounds } = inside
    const { now, zone, project, files, note } = inside
    const { refusal, tooMany } = Limits.of(inside)
    const wayIn = WayIn.of({
      atHome,
      signIn,
      accounts,
      shown: KeysShown.of(inside),
      bounds,
      files: files.paths,
      now,
      note,
    })
    const keyless = ({ request, url }: Asked): Promise<Response> => wayIn.refuse(request, url)
    const reach = reaching(project)
    /** Whether somebody may open an account by themselves, for each opens one. */
    const mayOpen = (maker: Maker | null): maker is SignedIn =>
      maker?.by === 'person' && !maker.hasOpened && signIn?.mayOpen(maker.person.number) === true
    const pages = Pages.of({
      files: files.paths,
      bounds,
      project,
      accounts,
      mayOpen,
      keepsLines,
      now,
      zone,
      keyless,
      note,
    })
    const sentBy: SentBy = async (asked, most) => {
      const words = await sentText(asked.request, most)
      return { ...asked, words, ...(await wayIn.whoAsks(asked.request, asked.url)) }
    }
    const nowhere = NowherePages.of({ accounts, inBothWays: pages.inBothWays, keepsLines, now })
    const asPage = AnswerPage.of({ atHome, files: files.paths, bounds, now, zone })
    const accountDoor = AccountDoor.of({
      accounts,
      pages,
      keyless,
      sentBy,
      bounds,
      files: files.paths,
      now,
      note,
    })

    const vocabulary = async (
      { account, project: its }: OfProject,
      asked: Asked,
    ): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)

      const { words, maker } = await sentBy(asked, MOST_OF_A_VOCABULARY)
      if (words === null) return tooLong(MOST_OF_A_VOCABULARY, note)
      if (!maker?.accounts.some((one) => one.name === account)) return nothingHere()

      // A vocabulary that nobody can read leaves no project behind.
      const reading = Vocabulary.read(words)
      if ('refused' in reading) return say(400, reading.refused)
      const enlisted = await accounts.enlist(account, its, now())
      if ('refused' in enlisted) return nothingChanged(enlisted)

      await project(enlisted.object).publish(words)
      const name = Address.nameOf(account, its)
      note({ level: 'info', what: 'a vocabulary was published', project: name })
      return say(204, '')
    }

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
      const { request, url } = asked
      if (asked.maker === null) return keyless(asked)

      const isOfReport = typeof about === 'object' && 'report' in about
      const most = isOfReport ? MOST_OF_AN_ANSWER : MOST_OF_A_DECISION
      const sent = await sentBy(asked, most)
      if (sent.words === null) return tooLong(most, note)

      const { maker } = sent
      const question = Decision.read(about, sent.words)
      if ('refused' in question) return say(400, question.refused)

      const decided = question.read
      const outcome = await reach(name, sent)?.decide(decided)
      if (!outcome) return noProject()

      const what = `a person decided: ${Decision.named(decided)}`
      if ('refused' in outcome) {
        note({ level: 'warn', what, project: name, why: outcome.refused })
        return nothingChanged(outcome)
      }
      const by = maker?.by === 'person' && { who: maker.person.number }
      note({ level: 'info', what, project: name, ...by })
      const follows = Choice.follows(decided)
      return wantsHtml(request)
        ? say(303, follows, { location: cameFrom(request, url, atHome) })
        : say(200, follows)
    }

    /** What an agent does with a task. A person does nothing here, nor an agent anywhere else. */
    const act = async (name: string, within: string, asked: Asked): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)

      const about = AboutIn.task(within)
      if (about === null) return nothingHere()
      const most = AboutIn.isReport(about) ? MOST_FOR_A_REPORTER : MOST_OF_AN_ACT
      const sent = await sentBy(asked, most)
      if (sent.words === null) return tooLong(most, note)

      const reading = AgentAct.read(sent.words)
      if ('refused' in reading) return say(400, reading.refused)

      const outcome = await reach(name, sent)?.act(about, reading.read)
      if (!outcome) return noProject()

      const what = `an agent said: ${reading.read.does}`
      if ('refused' in outcome) {
        note({ level: 'warn', what, project: name, why: outcome.refused })
        return nothingChanged(outcome)
      }
      note({ level: 'info', what, project: name })
      const stands = Wording.text(
        ForAgent.stands(`${name}/${within}`, outcome.task, {
          isOfFault: typeof about === 'object' && 'fault' in about,
          ...outcome,
        }),
      )
      return say(ForAgent.isAsking(outcome.task) ? 202 : 200, stands)
    }

    type OfProjectByName = (name: string, asked: Asked) => Promise<Response>
    const lines = keepsLines
      ? LinesDoor.of({ pages: pages.ofLines, decision, reach, keyless, sentBy, note })
      : null

    /**
     * What lies within a project under one word. All that is written down of it is a page of lines at
     * home, and a file elsewhere.
     */
    const byWord = new Map<string, OfProjectByName>([
      ...handedOver({ project, keyless, sentBy, note }),
      ['rounds', roundsDoor({ project, keyless, sentBy, tooMany, note })],
      ...(keepsLines
        ? []
        : ([
            [TakenAlong.at, onlyRead(TakenAlong.by({ exports, reach, keyless, now, note }))],
          ] as const)),
    ])

    const mapsAt = MapsDoor.of({ project, keyless, sentBy, tooMany, note })
    const reportsAt = ReportsDoor.of({
      project,
      list: pages.reports,
      keyless,
      sentBy,
      tooMany,
      secondsLeft: () => secondsLeftOf('today', now()),
      note,
    })

    const notesAt = NotesDoor.of({
      project,
      one: pages.daybook.one,
      keyless,
      sentBy,
      tooMany,
      now,
      zone,
      note,
    })

    /** What has all projects on one page. */
    const everywhere = new Map<string, (asked: Asked) => Promise<Response>>([
      ...pages.everywhere,
      ...(lines?.everywhere ?? []),
    ])

    const ofProject = async (its: OfProject, asked: Asked): Promise<Response> => {
      const { method } = asked.request
      if (method === 'GET') return pages.project(Address.nameOf(its.account, its.project), asked)
      if (method === 'PUT') return vocabulary(its, asked)
      return say(405, 'A project takes a message or a vocabulary.', { allow: 'GET, POST, PUT' })
    }

    const ofQueue = async (
      name: string,
      task: string | undefined,
      asked: Asked,
    ): Promise<Response> => {
      const { method } = asked.request
      if (task === undefined) return method === 'GET' ? pages.queue(asked, name) : isRead()
      return method === 'POST'
        ? act(name, task, asked)
        : say(405, `This takes what an agent does. Read it at /${name}/${task}.`, { allow: 'POST' })
    }

    /** A problem, a fact, a report or a setting: what it is, and what a person decides about it. */
    const aboutOne = async (name: string, within: string, asked: Asked): Promise<Response> => {
      const { method } = asked.request
      const about = AboutIn.task(within)
      const decides = Decision.isSetting(within) ? within : about
      if (decides === null) return nothingHere()
      if (method === 'POST') return decision(name, decides, asked)
      if (method !== 'GET' || about === null) {
        return say(405, 'This takes what a person decides.', { allow: 'POST' })
      }
      if (typeof about === 'number') return pages.problem(name, about, asked)
      return AboutIn.isReport(about)
        ? pages.report(name, about.report, asked)
        : pages.fact(name, about, asked)
    }

    /** What lies behind the name of a project: its logs, its source maps, its queue, its problems, trust and autofix. */
    const inProject = async (name: string, within: string, asked: Asked): Promise<Response> => {
      const { request } = asked
      const named =
        byWord.get(within) ??
        reportsAt(within) ??
        notesAt(within) ??
        mapsAt(within) ??
        lines?.within(within)
      if (named !== undefined) return named(name, asked)

      const lookAt =
        pages.happenedAt(within) ?? pages.measuredAt(within) ?? pages.daybook.within(within)
      if (lookAt !== null && request.method === 'GET') return lookAt(name, asked)
      const onQueue = QUEUE.exec(within)
      if (onQueue !== null) return ofQueue(name, onQueue.groups?.['task'], asked)
      return aboutOne(name, within, asked)
    }

    /** What somebody comes for, and whether it is known who they are. */
    const comingFor = async (
      request: Request,
      url: URL,
      address: Address | null,
    ): Promise<Coming> => {
      if (request.method === 'PUT' && address?.project === null) {
        return { is: 'setting up', account: address.account, isKnown: await shows(request, key) }
      }
      const { maker, site } = await wayIn.whoAsks(request, url)
      const isOfSite = site !== null && address?.within?.startsWith('reports') === true
      const isKnown = maker !== null || isOfSite
      return { is: 'question', asked: { request, url, maker, site }, isKnown }
    }

    const question = async (asked: Asked, address: Address | null): Promise<Response> => {
      const { request, url, maker } = asked
      const isGet = request.method === 'GET'
      const isNew = url.pathname === '/' && isGet && maker?.accounts.length === 0
      if ((isNew || url.pathname === OPENING) && mayOpen(maker))
        return accountDoor.open(maker, request, url)
      if (url.pathname === '/' && isGet) return pages.first(asked)
      if (url.pathname === '/queue') return isGet ? pages.queue(asked, null) : isRead()
      const signing = await wayIn.answer(request, url, maker)
      if (signing !== null) return signing
      const ofAll = everywhere.get(url.pathname) ?? pages.daybook.ofAll(url.pathname)
      if (ofAll && isGet) return ofAll(asked)
      if (url.pathname.startsWith('/_/') && isGet) return file(url.pathname)

      if (address === null) return nothingHere()
      if (address.project === null) return accountDoor.answer(address.account, asked)
      const { account, project: its, within } = address
      return within === null
        ? ofProject({ account, project: its }, asked)
        : inProject(Address.nameOf(account, its), within, asked)
    }

    const answer = async (
      request: Request,
      url: URL,
      address: Address | null,
    ): Promise<Response> => {
      const coming = await comingFor(request, url, address)
      const refused = refusal(request, url, coming.isKnown)
      if (refused !== null) return refused

      if (coming.is === 'question') {
        const { asked } = coming
        const its = asked.maker?.accounts ?? (asked.site ? [asked.site] : [])
        const answered = nowhere(await question(asked, Address.ofToday(address, its)), asked)
        return request.method === 'GET' || asked.maker === null
          ? answered
          : lettingGo(await answered)
      }
      return coming.isKnown
        ? accountDoor.setUp(coming.account, request)
        : wayIn.refuse(request, url)
    }

    return { answer, asPage, leaving }
  },
} as const
