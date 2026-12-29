import { Key } from '@reflex/accounts'
import { Choice, ForAgent, Wording, type Decided } from '@reflex/handover'
import { FactAt, type TooMany } from '@reflex/ledger'
import { Vocabulary } from '@reflex/messages'
import { stylesWith } from '@reflex/page'
import { Version } from '@reflex/problems'
import { SessionCookie } from '@reflex/sign-in'
import { PackedSpot, SourceMap } from '@reflex/spots'
import { sentText, type Noted, type Strangers } from '@reflex/strangers'
import { AccountDoor, OPENING } from './account-door.ts'
import type { AccountsInside } from './accounts-inside.ts'
import { Address } from './address.ts'
import { AgentAct } from './agent-act.ts'
import { reachedBy, reaching, type Asked, type SentBy } from './asked.ts'
import { boundsOf } from './bounds.ts'
import { Decision } from './decision.ts'
import { digestOf } from './digest-of.ts'
import { LinesDoor } from './lines-door.ts'
import { readMapList } from './map-list.ts'
import { namesTaken } from './names-taken.ts'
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
import { TakenAlong } from './taken-along.ts'
import { addressOf, keyIn, shows, WayIn, type Maker, type SignedIn, type SignIn } from './way-in.ts'

const KILOBYTE = 1024

/** How many bytes there may be of each: docs/specs/009-sending/messages.md, "What is refused". */
const MOST = 64 * KILOBYTE
const MOST_WITH_LOGS = 1024 * KILOBYTE
const MOST_OF_A_VOCABULARY = 1024 * KILOBYTE
/** The names of some 10,000 packed files, each with its digest. */
const MOST_OF_NAMES = 1024 * KILOBYTE
const MOST_OF_A_LIST = 1024 * KILOBYTE
const MOST_OF_A_MAP = 8 * 1024 * KILOBYTE
const MOST_OF_A_DECISION = KILOBYTE
const MOST_OF_AN_ACT = 32 * KILOBYTE

/** Where the messages of a project go, and how many a month may. */
export type Taken = { readonly object: string; readonly most: number }

/** All that is behind the door. */
export type Inside = {
  /** Whether it listens to its own machine alone, and so asks nobody who they are. */
  readonly atHome: boolean
  /** Whether it keeps whole log lines, as one at home does whoever it asks. */
  readonly keepsLines: boolean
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
  /** Counts what each key and each session asks, for all of them ask one list. */
  readonly callers: Strangers
  /** Counts how often all that is kept of a project is taken along. */
  readonly exports: Strangers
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
const aboutIn = (within: string): AboutTask | 'trust' | null =>
  within === 'trust' ? within : aboutTask(within)

/** What lies behind this within a project is for agents: `queue` itself, and each task on it. */
const QUEUE = /^queue(?:\/(?<task>.+))?$/

/** What lies behind this within a project is one of the things that go wrong in its log lines. */
const FAULT = /^errors\/(?<number>[1-9]\d{0,14})$/

/** What lies behind this within a project are the source maps of a version, each of a packed file. */
const MAPS = /^maps\/(?<version>[^/]+)(?:\/(?<file>.+))?$/

const isRead = (): Response => say(405, 'The queue is only read here.', { allow: 'GET' })

/** Whether a browser sends this from the page of another site. Whoever is no browser tells no origin. */
const isFromElsewhere = (request: Request, url: URL): boolean => {
  const origin = request.headers.get('origin')
  return origin !== null && origin !== url.origin
}

/** Until the next day begins, or the next month, in the time of UTC. */
const secondsLeftOf = (what: TooMany['tooMany'], now: number): number => {
  const at = new Date(now)
  const [year, month, day] = [at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()]
  const next = what === 'today' ? Date.UTC(year, month, day + 1) : Date.UTC(year, month + 1)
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
    keepsLines,
    key,
    signIn,
    accounts,
    places,
    keys,
    strangers,
    guessers,
    callers,
    exports,
    framedBy,
    now,
    zone,
    project,
    files,
    note,
  }: Inside) => {
    const bounds = boundsOf(stylesWith(files.paths), framedBy)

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
    const sentBy: SentBy = async (asked, most) => {
      const words = await sentText(asked.request, most)
      return { ...asked, words, maker: await wayIn.makerOf(asked.request, asked.url) }
    }
    const { logs, sources } = LinesDoor.of({ reach, keyless, sentBy, now, note })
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

    /** How long whoever shows this key or session has to wait, by what it is known as and never by itself. */
    const waitOfCaller = async (request: Request): Promise<number> => {
      const shown = keyIn(request) ?? SessionCookie.read(request.headers.get('cookie'))
      return shown === null ? 0 : callers.waitOf(await Key.digestOf(shown))
    }
    const tooOften = (wait: number): Response => {
      note({ level: 'warn', what: 'a key or a session asked more than it may in a minute' })
      return say(429, `This takes ${callers.mostAMinute} requests a minute with a key.`, {
        'retry-after': `${wait}`,
      })
    }

    const tooMany = ({ tooMany: when }: TooMany, name: string): Response => {
      const what = `a project told more than it may ${when}`
      note({ level: 'warn', what, project: name })
      return say(429, `This project told all that it may ${when}.`, {
        'retry-after': `${secondsLeftOf(when, now())}`,
      })
    }

    const message = async (
      { account, project: its }: OfProject,
      request: Request,
      isKnown: boolean,
    ): Promise<Response> => {
      const most = keepsLines ? MOST_WITH_LOGS : MOST
      const words = await sentText(request, most)
      if (words === null) return tooLong(most, note)

      const name = Address.nameOf(account, its)
      let wait = 0
      const goesTo = await places.recall(name, async () => {
        wait = isKnown ? await waitOfCaller(request) : 0
        return wait > 0 ? null : accounts.takes(account, its)
      })
      if (wait > 0) return tooOften(wait)
      const outcome =
        goesTo &&
        (await project(goesTo.object).take(words, keepsLines ? Infinity : goesTo.most, isKnown))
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
      if ('tooMany' in outcome) return tooMany(outcome, name)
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

    /** What the makers call the events of a project, for whoever reads how often they happened. */
    const names = async (name: string, asked: Asked): Promise<Response> => {
      if (asked.request.method !== 'PUT') {
        return say(405, 'This takes what the events are called.', { allow: 'PUT' })
      }
      if (asked.maker === null) return keyless(asked)

      const sent = await sentBy(asked, MOST_OF_NAMES)
      if (sent.words === null) return tooLong(MOST_OF_NAMES, note)

      const reached = reachedBy(sent).find((one) => one.name === name)
      const outcome = reached && (await project(reached.object).takeNames(sent.words))
      if (!outcome) return noProject()
      if ('refused' in outcome) {
        note({ level: 'warn', what: 'names of events were refused', project: name })
        return say(400, outcome.refused)
      }

      note({ level: 'info', what: 'the events of a project were named', project: name })
      return say(200, namesTaken(outcome))
    }

    /** The makers say which packed files a version has, and hear of which the source map is not here. */
    const announced = async (name: string, version: string, asked: Asked): Promise<Response> => {
      const sent = await sentBy(asked, MOST_OF_A_LIST)
      if (sent.words === null) return tooLong(MOST_OF_A_LIST, note)

      const reading = readMapList(sent.words)
      if ('refused' in reading) return say(400, reading.refused)

      const reached = reachedBy(sent).find((one) => one.name === name)
      const outcome =
        reached && (await project(reached.object).announceMaps(version, reading.read, reached.most))
      if (!outcome) return noProject()
      if ('tooMany' in outcome) return tooMany(outcome, name)

      note({ level: 'info', what: 'the source maps of a version were announced', project: name })
      return Response.json(outcome.wanted, { headers: GUARDS })
    }

    const sourceMap = async (
      name: string,
      { version = '', file }: Partial<Record<string, string>>,
      asked: Asked,
    ): Promise<Response> => {
      const { request } = asked
      if (request.method !== 'PUT') {
        return say(405, 'This takes the source map of a file.', { allow: 'PUT' })
      }
      if (asked.maker === null) return keyless(asked)
      const isOfVersion = Version.isName(version)
      if (isOfVersion && file === undefined) return announced(name, version, asked)
      if (!isOfVersion || file === undefined || !PackedSpot.isFile(file)) {
        return say(
          400,
          'the address has to be maps, a version and a script, such as maps/1.0.4/main.js',
        )
      }

      const sent = await sentBy(asked, MOST_OF_A_MAP)
      if (sent.words === null) return tooLong(MOST_OF_A_MAP, note)

      const reading = SourceMap.blocks(sent.words)
      if ('refused' in reading) return say(400, reading.refused)

      const reached = reachedBy(sent).find((one) => one.name === name)
      const outcome =
        reached &&
        (await project(reached.object).keepMap(
          version,
          file,
          { digest: await digestOf(sent.words), blocks: reading.read },
          reached.most,
        ))
      if (!outcome) return noProject()
      if ('tooMany' in outcome) return tooMany(outcome, name)
      if ('refused' in outcome) {
        note({
          level: 'warn',
          what: 'a source map was refused',
          project: name,
          why: outcome.refused,
        })
        return nothingChanged(outcome)
      }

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
      const { request, url } = asked
      if (asked.maker === null) return keyless(asked)

      const sent = await sentBy(asked, MOST_OF_A_DECISION)
      if (sent.words === null) return tooLong(MOST_OF_A_DECISION, note)

      const { maker } = sent
      const question = Decision.read(about, sent.words)
      if ('refused' in question) return say(400, question.refused)

      const decided = question.read
      const outcome = await reach(name, sent)?.decide(decided)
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
      const sent = await sentBy(asked, MOST_OF_AN_ACT)
      if (sent.words === null) return tooLong(MOST_OF_AN_ACT, note)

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
      const stands = Wording.text(ForAgent.stands(`${name}/${within}`, outcome.task))
      return say(ForAgent.isAsking(outcome.task) ? 202 : 200, stands)
    }

    const fault = async (name: string, number: number, asked: Asked): Promise<Response> => {
      const { method } = asked.request
      if (method === 'GET') return pages.fault(name, number, asked)
      return method === 'POST'
        ? decision(name, { fault: number }, asked)
        : say(405, 'This takes what becomes of a fault.', { allow: 'GET, POST' })
    }

    type OfProjectByName = (name: string, asked: Asked) => Promise<Response>
    const onlyRead =
      (read: OfProjectByName): OfProjectByName =>
      async (name, asked) =>
        asked.request.method === 'GET' ? read(name, asked) : nothingHere()

    /**
     * What lies within a project under one word. All that is written down of it is a page of lines at
     * home, and a file elsewhere.
     */
    const byWord = new Map<string, OfProjectByName>([
      ['names', names],
      ...(keepsLines
        ? ([
            ['logs', onlyRead(logs)],
            ['errors', onlyRead(pages.errors)],
            ['sources', sources],
          ] as const)
        : ([
            [TakenAlong.at, onlyRead(TakenAlong.by({ exports, reach, keyless, now, note }))],
          ] as const)),
    ])

    const ofProject = async (its: OfProject, asked: Asked): Promise<Response> => {
      const { method } = asked.request
      if (method === 'GET') return pages.project(Address.nameOf(its.account, its.project), asked)
      if (method === 'PUT') return vocabulary(its, asked)
      return say(405, 'A project takes a message or a vocabulary.', { allow: 'GET, POST, PUT' })
    }

    /** What lies behind the name of a project: its logs, its source maps, its queue, its problems, and trust. */
    const inProject = async (name: string, within: string, asked: Asked): Promise<Response> => {
      const { request } = asked
      const named = byWord.get(within)
      if (named !== undefined) return named(name, asked)

      const ofFault = keepsLines ? FAULT.exec(within)?.groups?.['number'] : undefined
      if (ofFault !== undefined) return fault(name, Number(ofFault), asked)

      const lookAt = pages.happenedAt(within)
      if (lookAt !== null) return request.method === 'GET' ? lookAt(name, asked) : nothingHere()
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
      const everywhere = pages.everywhere.get(url.pathname)
      if (everywhere !== undefined && isGet) return everywhere(asked)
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
      const isMessage = request.method === 'POST' && address?.project && address.within === null
      const wait = atHome || isMessage ? 0 : await waitOfCaller(request)
      if (wait > 0) return tooOften(wait)

      const coming = await comingFor(request, url, address)
      const refused = refusal(request, url, coming.isKnown)
      if (refused !== null) return refused

      if (coming.is === 'message') return message(coming.of, request, coming.isKnown)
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
