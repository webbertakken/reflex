import { Choice, ForAgent, Wording, type Decided } from '@reflex/handover'
import { FactAt, type LogQuestion } from '@reflex/ledger'
import { Vocabulary } from '@reflex/messages'
import { styleOfAccount, styleOfProblem, styleWith } from '@reflex/page'
import { Version } from '@reflex/problems'
import type { Reading } from '@reflex/reading'
import { PackedSpot, SourceMap } from '@reflex/spots'
import { sentText, type Noted, type Strangers } from '@reflex/strangers'
import { AccountDoor, OPENING } from './account-door.ts'
import type { AccountsInside } from './accounts-inside.ts'
import { Address } from './address.ts'
import { AgentAct } from './agent-act.ts'
import { reaching, type Asked } from './asked.ts'
import { boundsOf } from './bounds.ts'
import { Decision } from './decision.ts'
import { LogText } from './log-text.ts'
import { OWN_NAMES } from './own-names.ts'
import { Pages, type PageFiles } from './pages.ts'
import type { AboutTask, ProjectInside } from './project-inside.ts'
import type { Remembered } from './remembered.ts'
import {
  GUARDS,
  noProject,
  nothingChanged,
  nothingHere,
  say,
  tooLong,
  wantsHtml,
  whyOf,
} from './say.ts'
import { addressOf, shows, WayIn, type Maker, type SignedIn, type SignIn } from './way-in.ts'

const KILOBYTE = 1024

/** How many bytes there may be of each: docs/specs/009-sending/messages.md, "What is refused". */
const MOST = 64 * KILOBYTE
const MOST_WITH_LOGS = 1024 * KILOBYTE
const MOST_OF_A_VOCABULARY = 1024 * KILOBYTE
const MOST_OF_A_MAP = 8 * 1024 * KILOBYTE
const MOST_OF_A_DECISION = KILOBYTE
const MOST_OF_AN_ACT = 32 * KILOBYTE

/** Where the messages of a project go, and how many a month may. */
export type Taken = { readonly object: string; readonly most: number }

/** All that is behind the door. */
export type Inside = {
  readonly atHome: boolean
  /** What whoever runs this Reflex shows to open an account. It reads nothing of any. */
  readonly key: string | null
  /** How a person gets in, or null where only keys open anything. */
  readonly signIn: SignIn | null
  /** Who may reach what. Nothing is reached but by what this answers. */
  readonly accounts: AccountsInside
  /** Where messages went lately, and by which keys they came. */
  readonly places: Remembered<Taken>
  readonly keys: Remembered<string>
  /** Counts what comes without a key. */
  readonly strangers: Strangers
  /** Counts the keys and the sessions that are shown and are none. */
  readonly guessers: Strangers
  /** The origins of the software that may show a page in a frame. */
  readonly framedBy: readonly string[]
  readonly now: () => number
  /** The time zone of whoever reads, when they name none. */
  readonly zone: string
  /** The project that this object keeps. One that nothing names is never asked anything, or it would exist. */
  readonly project: (object: string) => ProjectInside
  readonly files: PageFiles
  readonly note: (noted: Noted) => void
}

/** A project by its address, and nothing within it. */
type OfProject = { readonly account: string; readonly project: string }

/** What somebody comes for, and whether a key or a session says who they are. */
type Coming = { readonly isKnown: boolean } & (
  | { readonly is: 'message'; readonly of: OfProject }
  /** Of an account, by whoever runs this Reflex. */
  | { readonly is: 'setting up'; readonly account: string }
  | { readonly is: 'question'; readonly asked: Asked }
)

const PROBLEM = /^[1-9]\d{0,14}$/

const aboutTask = (within: string): AboutTask | null =>
  PROBLEM.test(within) ? Number(within) : FactAt.read(within)

/** What a person can decide about, by its address within a project. */
const aboutIn = (within: string): Decided['about'] | null =>
  within === 'trust' ? within : aboutTask(within)

/** What lies behind this within a project is for agents: `queue` itself, and each task on it. */
const QUEUE = /^queue(?:\/(?<task>.+))?$/

/** Behind this within a project is all that is kept of it, for whoever takes it along. */
const KEPT = 'kept.json'

/** What lies behind this within a project are source maps, each of a packed file of a version. */
const MAPS = /^maps\/(?<version>[^/]+)\/(?<file>.+)$/

const isRead = (): Response => say(405, 'The queue is only read here.', { allow: 'GET' })

/** Whether a browser sends this from the page of another site. Whoever is no browser tells no origin. */
const isFromElsewhere = (request: Request, url: URL): boolean => {
  const origin = request.headers.get('origin')
  return origin !== null && origin !== url.origin
}

/** Until the first of the next month, in the time of UTC. */
const secondsLeftInMonth = (now: number): number => {
  const today = new Date(now)
  const next = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1)
  return Math.ceil((next - now) / 1000)
}

/** The page that somebody came from, with what they had asked of it. */
const cameFrom = (request: Request, url: URL, atHome: boolean): string => {
  const from = URL.parse(request.headers.get('referer') ?? '')
  if (from?.origin !== url.origin) return '/'
  return `${Address.read(from.pathname, atHome) === null ? '/' : from.pathname}${from.search}`
}

/** The way in to a Reflex, for projects, for their makers and for agents. */
export const Door = {
  of: ({
    atHome,
    key,
    signIn,
    accounts,
    places,
    keys,
    strangers,
    guessers,
    framedBy,
    now,
    zone,
    project,
    files,
    note,
  }: Inside) => {
    const bounds = boundsOf([styleWith(files.paths), styleOfProblem, styleOfAccount], framedBy)

    const wayIn = WayIn.of({
      atHome,
      signIn,
      accounts,
      keys,
      guessers,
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
      now,
      zone,
      keyless,
      note,
    })
    const accountDoor = AccountDoor.of({
      accounts,
      pages,
      keyless,
      bounds,
      files: files.paths,
      now,
      note,
    })

    const message = async (
      { account, project: its }: OfProject,
      request: Request,
    ): Promise<Response> => {
      const most = atHome ? MOST_WITH_LOGS : MOST
      const words = await sentText(request, most)
      if (words === null) return tooLong(most, note)

      const name = Address.nameOf(account, its)
      const goesTo = await places.recall(name, async () => accounts.takes(account, its))
      const outcome = goesTo && (await project(goesTo.object).take(words, goesTo.most))
      if (outcome === null) {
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
      if ('tooMany' in outcome) {
        note({ level: 'warn', what: 'a project told more than it may in a month', project: name })
        return say(429, 'This project told all messages that it may in this month.', {
          'retry-after': `${secondsLeftInMonth(now())}`,
        })
      }
      if (outcome.unmapped !== null) {
        const what = 'no source map tells where an error arose'
        note({ level: 'warn', what, project: name, why: outcome.unmapped })
      }
      return say(204, '')
    }

    const vocabulary = async (
      { account, project: its }: OfProject,
      asked: Asked,
    ): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)
      if (!asked.maker.accounts.some((one) => one.name === account)) return nothingHere()

      const words = await sentText(asked.request, MOST_OF_A_VOCABULARY)
      if (words === null) return tooLong(MOST_OF_A_VOCABULARY, note)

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
      if (words === null) return tooLong(MOST_OF_A_MAP, note)

      const reading = SourceMap.blocks(words)
      if ('refused' in reading) return say(400, reading.refused)

      const kept = await reach(name, asked)?.keepMap(version, file, reading.read)
      if (!kept) return noProject()

      note({ level: 'info', what: 'a source map was handed over', project: name })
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
      const { request, url, maker } = asked
      if (asked.maker === null) return keyless(asked)

      const words = await sentText(request, MOST_OF_A_DECISION)
      if (words === null) return tooLong(MOST_OF_A_DECISION, note)

      const question = Decision.read(about, words)
      if ('refused' in question) return say(400, question.refused)

      const decided = question.read
      const outcome = await reach(name, asked)?.decide(decided)
      if (!outcome) return noProject()

      const what = `a person decided: ${decided.does}`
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

      const about = aboutTask(within)
      if (about === null) return nothingHere()
      const words = await sentText(asked.request, MOST_OF_AN_ACT)
      if (words === null) return tooLong(MOST_OF_AN_ACT, note)

      const reading = AgentAct.read(words)
      if ('refused' in reading) return say(400, reading.refused)

      const outcome = await reach(name, asked)?.act(about, reading.read)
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

    const logs = async (name: string, asked: Asked): Promise<Response> => {
      const { searchParams } = asked.url
      const question: Reading<LogQuestion> = LogText.question(searchParams)
      if ('refused' in question) return say(400, question.refused)

      const page = await reach(name, asked)?.logs(question.read)
      return page ? say(200, LogText.of(page, searchParams)) : noProject()
    }

    /** All that is kept of a project, as a file. At home its database is one already. */
    const asJson = async (name: string, asked: Asked): Promise<Response> => {
      const { maker } = asked
      if (maker === null) return keyless(asked)
      const kept = await reach(name, asked)?.asJson()
      if (!kept) return noProject()

      const by = maker.by === 'person' && { who: maker.person.number }
      note({ level: 'info', what: 'somebody took along what is kept', project: name, ...by })
      const called = `${name.replace('/', '-')}-${new Date(now()).toISOString().slice(0, 10)}.json`
      const headers = {
        'content-type': 'application/json',
        'content-disposition': `attachment; filename="${called}"`,
      }
      return new Response(kept, { headers: { ...GUARDS, ...headers } })
    }

    const ofProject = async (its: OfProject, asked: Asked): Promise<Response> => {
      const { method } = asked.request
      if (method === 'GET') return pages.project(Address.nameOf(its.account, its.project), asked)
      if (method === 'PUT') return vocabulary(its, asked)
      return say(405, 'A project takes a message or a vocabulary.', { allow: 'GET, POST, PUT' })
    }

    /** What lies behind the name of a project: its logs, its source maps, its queue, its problems, and trust. */
    const inProject = async (name: string, within: string, asked: Asked): Promise<Response> => {
      const { request } = asked
      if (within === 'logs') {
        return atHome && request.method === 'GET' ? logs(name, asked) : nothingHere()
      }
      if (within === KEPT && !atHome && request.method === 'GET') return asJson(name, asked)
      const ofMap = MAPS.exec(within)?.groups
      if (ofMap !== undefined) return sourceMap(name, ofMap, asked)

      const onQueue = QUEUE.exec(within)
      if (onQueue !== null) {
        const task = onQueue.groups?.['task']
        if (task === undefined) {
          return request.method === 'GET' ? pages.queue(asked, name) : isRead()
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
      return typeof about === 'number'
        ? pages.problem(name, about, asked)
        : pages.fact(name, about, asked)
    }

    /** What somebody comes for, and whether it is known who they are. */
    const comingFor = async (
      request: Request,
      url: URL,
      address: Address | null,
    ): Promise<Coming> => {
      if (request.method === 'POST' && address?.project && address.within === null) {
        const { account, project: its } = address
        const isKnown = atHome || (await wayIn.isOf(account, request))
        return { is: 'message', of: { account, project: its }, isKnown }
      }
      if (request.method === 'PUT' && address?.project === null) {
        return { is: 'setting up', account: address.account, isKnown: await shows(request, key) }
      }
      const maker = await wayIn.makerOf(request, url)
      return { is: 'question', asked: { request, url, maker }, isKnown: maker !== null }
    }

    /** What nobody may, whatever it is: send more than there may be, or speak for another site. */
    const refusal = (request: Request, url: URL, isKnown: boolean): Response | null => {
      const wait = isKnown ? 0 : strangers.waitOf(addressOf(request))
      if (wait > 0) {
        note({ level: 'warn', what: 'a stranger sent more than there may be in a minute' })
        return say(429, `This takes ${strangers.mostAMinute} requests a minute without a key.`, {
          'retry-after': `${wait}`,
        })
      }
      if (request.method === 'GET' || !isFromElsewhere(request, url)) return null
      note({ level: 'warn', what: 'a page of another site spoke for a project' })
      return say(403, 'A page of another site may not speak for a project.')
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
      if (url.pathname.startsWith('/_/') && isGet) return file(url.pathname)

      if (address === null) return nothingHere()
      if (address.project === null) return accountDoor.answer(address.account, asked)
      const { account, project: its, within } = address
      return within === null
        ? ofProject({ account, project: its }, asked)
        : inProject(Address.nameOf(account, its), within, asked)
    }

    const answer = async (request: Request): Promise<Response> => {
      const url = new URL(request.url)
      if (atHome && !OWN_NAMES.has(url.hostname)) {
        note({ level: 'warn', what: 'somebody asked by another name than its own' })
        return say(421, 'This Reflex is at home, and answers there alone.')
      }
      const address = Address.read(url.pathname, atHome)
      const coming = await comingFor(request, url, address)
      const refused = refusal(request, url, coming.isKnown)
      if (refused !== null) return refused

      if (coming.is === 'message') return message(coming.of, request)
      if (coming.is === 'question') return question(coming.asked, address)
      return coming.isKnown
        ? accountDoor.setUp(coming.account, request)
        : wayIn.refuse(request, url)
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
