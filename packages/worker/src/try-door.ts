import { createHash } from 'node:crypto'
import { Accounts } from '@reflex/accounts'
import { Ledger, type Sql } from '@reflex/ledger'
import { memory } from '@reflex/ledger/memory'
import { note, Strangers, type Noted } from '@reflex/strangers'
import { AccountsInside } from './accounts-inside.ts'
import { AgentAct } from './agent-act.ts'
import { boundsOfPages } from './bounds.ts'
import { Decision } from './decision.ts'
import { Door, type Inside } from './door.ts'
import type { PageFiles } from './pages.ts'
import type { ProjectInside } from './project-inside.ts'
import { Questions } from './questions.ts'
import { Remembered } from './remembered.ts'
import { streamOf } from './stream-of.ts'

// A door with projects in memory behind it, for the tests of the door.

export const now = Date.parse('2026-12-26T10:00:00Z')

export const vocabulary = { users: 'visits', steps: ['pull'], events: { page: { open: [] } } }
export const visit = { place: 'browser', version: '4.8.1', by: 'person', runs: 1 }

const files: PageFiles = {
  paths: {
    sentences: '/_/sentences.woff2',
    mono: '/_/mono.woff2',
    script: '/_/page.js',
    account: '/_/account.js',
    lines: '/_/lines.js',
    wayIn: '/_/way-in.js',
  },
  at: (path) =>
    path === '/_/page.js' ? { type: 'text/javascript', bytes: new Uint8Array([49]) } : null,
}

/** A project as the Worker sees it, on a database in memory. */
export const projectOn = (sql: Sql, atHome: boolean): ProjectInside => {
  const ledger = Ledger.open(sql, { atHome })

  return {
    publish: async (text) => ledger.publish(text, now),
    takeNames: async (text) => ledger.kept()?.takeNames(text) ?? null,
    takeFace: async (text) => ledger.kept()?.takeFace(text) ?? null,
    face: async () => ledger.kept()?.face() ?? null,
    takeRounds: async (rounds, most) => ledger.kept()?.takeRounds(rounds, now, most) ?? null,
    take: async (text, most, hasKey) => ledger.kept()?.take(text, now, most, hasKey) ?? null,
    uses: async () => ledger.kept()?.uses(now) ?? null,
    asJson: async () => {
      const pieces = ledger.kept()?.asJson()
      return pieces === undefined ? null : streamOf(pieces, note)
    },
    announceMaps: async (version, packed, most) =>
      ledger.kept()?.announceMaps(version, packed, now, most) ?? null,
    keepMap: async (version, file, map, most) =>
      ledger.kept()?.keepMap(version, file, map, now, most) ?? null,
    tellSources: async (text) => ledger.kept()?.tellSources(text) ?? null,
    errors: async (chosen, time, asked) =>
      ledger.kept()?.logs.errors(chosen, time, asked, now) ?? null,
    openSince: async (since) => ledger.kept()?.logs.openSince(since, now) ?? null,
    fault: async (number, looked) => ledger.kept()?.fault(number, looked, now) ?? null,
    lines: async (chosen, time, asked) =>
      ledger.kept()?.logs.lines(chosen, time, asked, now) ?? null,
    line: async (number, around) => ledger.kept()?.logs.lineSeen(number, around, now) ?? null,
    news: async (since) => ledger.kept()?.news(since, now, 4) ?? null,
    fact: async (fact) => ledger.kept()?.fact(fact, now) ?? null,
    find: async (words, most) => ledger.kept()?.find(words, now, most) ?? null,
    whatHappened: async () => ledger.kept()?.whatHappened(now) ?? null,
    whole: async () => ledger.kept()?.project(now, 12) ?? null,
    happenedThere: async (isByWeek) =>
      ledger.kept()?.happenedThere(now, isByWeek ? 'by the week' : 'in one number') ?? null,
    measured: async () => ledger.kept()?.measured.all(now) ?? null,
    measurement: async (path) => ledger.kept()?.measured.one(path, now) ?? null,
    problem: async (number) => ledger.kept()?.whole(number, now) ?? null,
    queue: async () => ledger.kept()?.queue(now) ?? null,
    act: async (about, says) => {
      const kept = ledger.kept()
      return kept && AgentAct.carryOut(kept, about, says, now)
    },
    takeReport: async (text, most) => ledger.kept()?.takeReport(text, now, most) ?? null,
    reportsOf: async (reporter, name) => ledger.kept()?.reportsOf(reporter, name) ?? null,
    reportNews: async (reporter, since) => ledger.kept()?.reports.newsFor(reporter, since) ?? null,
    reportPicture: async (number, nth, reporter) =>
      ledger.kept()?.reports.picture(number, nth, reporter) ?? null,
    starReport: async (number, text) => ledger.kept()?.reports.star(number, text, now) ?? null,
    forgetReporter: async (reporter) => ledger.kept()?.reports.forgetReporter(reporter) ?? null,
    report: async (number) => ledger.kept()?.report(number) ?? null,
    reports: async (asked) => ledger.kept()?.reports.list(asked) ?? null,
    takeNote: async (text, most) => ledger.kept()?.notes.take(text, now, most) ?? null,
    nameInNote: async (number, text) => ledger.kept()?.notes.name(number, text) ?? null,
    takeBackNote: async (number) => ledger.kept()?.notes.takeBack(number, now) ?? null,
    note: async (number) => ledger.kept()?.notes.one(number) ?? null,
    notesAbout: async (about) => ledger.kept()?.notes.about(about) ?? null,
    lastNote: async () => ledger.kept()?.notes.last() ?? null,
    dayOfNotes: async (asked) => ledger.kept()?.notes.day(asked) ?? null,
    notesOfKind: async (kind, before, most) =>
      ledger.kept()?.notes.ofKind(kind, before, most) ?? null,
    decide: async (decided) => {
      const kept = ledger.kept()
      return kept && Decision.carryOut(kept, decided, now)
    },
  }
}

type Setting = Partial<Pick<Inside, 'atHome' | 'keepsLines' | 'key' | 'signIn' | 'framedBy'>> & {
  /** What asks the list of the accounts, in the place of the list itself. */
  readonly around?: (inside: AccountsInside) => AccountsInside
  readonly broken?: Partial<ProjectInside>
  /** Which of them are, by the object that keeps them. All of them where nothing is said. */
  readonly isBroken?: (object: string) => boolean
  /** Gives each project its database. */
  readonly database?: () => Sql
}

const digestOf = (key: string): string => createHash('sha256').update(key).digest('hex')

/** Has `<name>'s key` open an account for its makers, and `<name>'s site` for its sites. */
const giveKeys = (accounts: ReturnType<typeof Accounts.on>, name: string): void => {
  accounts.keepKey(name, 'makers', digestOf(`${name}'s key`), now)
  accounts.keepKey(name, 'sites', digestOf(`${name}'s site`), now)
}

/** What a program shows that has the key of mona's account. */
export const mona = { authorization: "Bearer mona's key" }

/** A door with one account behind it that is called mona, or with none at home. */
export const open = ({
  atHome = false,
  keepsLines = atHome,
  key = 'a key',
  signIn = null,
  framedBy = [],
  broken = {},
  isBroken = () => true,
  database = memory,
  around = (inside) => inside,
}: Setting = {}) => {
  /** The projects that were asked something, by the object that keeps them. */
  const projects = new Map<string, ProjectInside>()
  const logged: Noted[] = []
  const clock = { now }

  const sql = memory()
  const accounts = Accounts.on(sql)
  const openAccount = (name: string): void => {
    accounts.open(name, { people: [], by: null }, now)
    giveKeys(accounts, name)
  }
  if (atHome) accounts.atHome(now)
  else openAccount('mona')
  const [account, begins] = atHome ? ['', ''] : ['mona', '/mona']

  const boundsFor = boundsOfPages(files.paths)
  const inside: Inside = {
    atHome,
    keepsLines,
    key,
    signIn,
    accounts: around(AccountsInside.on(sql)),
    places: Remembered.of(() => clock.now),
    keys: Remembered.of(() => clock.now),
    framedBy,
    strangers: Strangers.count(() => clock.now),
    guessers: Strangers.count(() => clock.now),
    callers: Strangers.count(() => clock.now, 600),
    exports: Strangers.count(() => clock.now, 3),
    project: (object) => {
      const known = projects.get(object) ?? {
        ...projectOn(database(), keepsLines),
        ...(isBroken(object) && broken),
      }
      projects.set(object, known)
      return known
    },
    now: () => clock.now,
    zone: 'Europe/Amsterdam',
    note: (noted) => {
      logged.push(noted)
    },
  }
  const questions = Questions.of({ ...inside, files, bounds: () => boundsFor(framedBy) })
  let timesAsked = 0
  const door = Door.of({
    ...inside,
    questions: async () => {
      timesAsked += 1
      return questions
    },
  })
  const host = atHome ? 'http://localhost:8787' : 'https://reflex.example'

  /** Asks something of the door, and gives the status and the words of its answer. */
  const ask = async (path: string, init?: RequestInit): Promise<[number, string]> => {
    const answer = await door(new Request(new URL(path, host), init))
    return [answer.status, await answer.text()]
  }
  const post = (body: unknown, headers: HeadersInit = {}, project = 'harbour') =>
    ask(`${begins}/${project}`, { method: 'POST', body: JSON.stringify(body), headers })
  const put = (body: unknown, headers: HeadersInit = mona, project = 'harbour') =>
    ask(`${begins}/${project}`, { method: 'PUT', body: JSON.stringify(body), headers })

  /** Puts a project on the list that nobody handed a vocabulary over for. */
  const enlist = (project: string) => accounts.enlist(account, project, now)
  /** The names of all projects in the account. */
  const names = () => accounts.whole(account, now).projects.map(({ name }) => name)

  return {
    door,
    /** How often it needed more than it takes to hear a message. */
    timesAsked: () => timesAsked,
    ask,
    post,
    put,
    logged,
    accounts,
    openAccount,
    enlist,
    names,
    projects,
    clock,
  }
}
