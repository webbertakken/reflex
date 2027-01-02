import type { Decided } from '@reflex/handover'
import {
  Ledger,
  type FactAt,
  type Kept,
  type Chosen,
  type FaultLookedAt,
  type FaultsAsked,
  type AroundAsked,
  type LogQuestion,
  type Stretches,
  type MapOfFile,
  type NewTask,
  type DayAsked,
  type ReportsAsked,
} from '@reflex/ledger'
import type { Round } from '@reflex/measuring'
import type { NoteKind, Signal } from '@reflex/notes'
import { note } from '@reflex/strangers'
import { DurableObject } from 'cloudflare:workers'
import versions from 'virtual:versions'
import { Address } from './address.ts'
import { AgentAct, type AgentSays } from './agent-act.ts'
import { Decision } from './decision.ts'
import type { Env } from './env.ts'
import { LinesSetting } from './lines-setting.ts'
import { Listener } from './listener.ts'
import { MovedTo } from './moved-to.ts'
import type { AboutTask, ProjectInside } from './project-inside.ts'
import { SameCode } from './same-code.ts'
import { sqlOf } from './sql-of.ts'
import { streamOf } from './stream-of.ts'
import { WholeDatabase, type Part } from './whole-database.ts'

const DAY = 86_400_000

/** How many problems of each state the first page has room for, if they are all of one project. */
const MOST_OF_A_STATE = 4

/** How many bytes may be there when source maps come, so that there is always room for what is told. */
const MOST_WITH_MAPS = 1024 ** 3

/** How many bytes another object can be handed at once: a message between two may have 32 MB. */
const MOST_TO_MOVE = 16 * 1024 ** 2

/** For how long all of it is still here after it was moved, for whoever has to go back. */
const KEPT_AFTER_MOVE = 30 * DAY

/** The same of its own page. */
const MOST_ON_ITS_PAGE = 12

/**
 * One project, with a database of its own. It does one thing at a time, so no task is ever taken
 * twice. All that it knows is in its ledger, for it can be woken up anywhere, at any time. What it is
 * called stands in the list of the accounts, and never here.
 */
export class Project extends DurableObject<Env> {
  readonly #lines = LinesSetting.read(this.env)
  readonly #sql = sqlOf(this.ctx.storage)
  #ledger = this.#open()

  /** The object that keeps all of this by now, or null while this one does. */
  #movedTo = MovedTo.read(this.#sql)

  /** Whether it is telling somebody of a new task already. */
  #isTelling = false

  constructor(...[ctx, env]: ConstructorParameters<typeof DurableObject<Env>>) {
    super(ctx, env)
    const updated = this.#ledger.updated()
    if (updated === null) return

    const what = `tables of a project went from number ${updated.from} to ${updated.to}`
    note({ level: 'info', what })
  }

  #open() {
    return Ledger.open(this.#sql, {
      atHome: this.env.AT_HOME === 'yes' || this.env.AT_HOME === 'with keys',
      linesFor: this.#lines.keptFor,
    })
  }

  /** Does one of the things below for a Worker that came with the same code as this. */
  ask(version: string, method: string, asked: readonly unknown[]) {
    // Whoever still asks here looked at the list before it was moved, and reads the other name there next time.
    if (this.#movedTo !== null) return { runs: { version: 'moved', built: 0 } }
    return SameCode.answer(
      this,
      { version: versions.project, built: versions.built },
      { version, method, asked },
    )
  }

  async publish(text: string) {
    const outcome = this.#ledger.publish(text, Date.now())
    await this.#wakeToForget()
    return outcome
  }

  takeNames(text: string) {
    return this.#ledger.kept()?.takeNames(text) ?? null
  }

  takeFace(text: string) {
    return this.#ledger.kept()?.takeFace(text) ?? null
  }

  face() {
    return this.#ledger.kept()?.face() ?? null
  }

  takeRounds(rounds: readonly Round[], most: number) {
    const outcome = this.#ledger.kept()?.takeRounds(rounds, Date.now(), most) ?? null
    if (outcome !== null && 'toTell' in outcome && outcome.toTell) this.ctx.waitUntil(this.#tell())
    return outcome
  }

  /** Hands all that it keeps to another object, and says which one has it. That never changes again. */
  moveTo(object: string): Promise<string> {
    return this.ctx.blockConcurrencyWhile(async () => {
      if (this.#movedTo !== null) return this.#movedTo
      const size = this.ctx.storage.sql.databaseSize
      if (size > MOST_TO_MOVE)
        throw new Error(`it has ${size} bytes, and ${MOST_TO_MOVE} can be moved`)

      await this.env.PROJECT.getByName(object).takeOver(WholeDatabase.of(this.#sql))
      MovedTo.write(this.#sql, object)
      this.#movedTo = object
      await this.ctx.storage.setAlarm(Date.now() + KEPT_AFTER_MOVE)
      return object
    })
  }

  /** Keeps all that another object kept, in the place of nothing. */
  async takeOver(parts: readonly Part[]) {
    WholeDatabase.into(this.#sql, parts)
    this.#ledger = this.#open()
    await this.#wakeToForget()
  }

  async take(text: string, most: number, hasKey: boolean): ReturnType<ProjectInside['take']> {
    // For a minute a Worker remembers where messages go, and none of them may be lost.
    if (this.#movedTo !== null) {
      return this.env.PROJECT.getByName(this.#movedTo).take(text, most, hasKey)
    }
    const kept = this.#ledger.kept()
    if (kept === null) return null

    const outcome = kept.take(text, Date.now(), most, hasKey)
    if (!('counted' in outcome)) return outcome

    if (outcome.toForget) await this.#wakeToForget()
    if (outcome.toTell) this.ctx.waitUntil(this.#tell())
    return outcome
  }

  /** Notes which packed files a version has, and gives those whose source map it lacks. */
  async announceMaps(version: string, files: Readonly<Record<string, string>>, most: number) {
    const outcome = this.#ledger.kept()?.announceMaps(version, files, Date.now(), most) ?? null
    if (outcome !== null) await this.#wakeToForget()
    return outcome
  }

  /** Keeps what tells where a packed file of a version came from. */
  async keepMap(version: string, file: string, map: MapOfFile, most: number) {
    const kept = this.#ledger.kept()
    if (kept === null) return null

    if (this.ctx.storage.sql.databaseSize > MOST_WITH_MAPS) {
      return { refused: 'this project keeps 1 GB already, so it takes no more source maps' }
    }
    const outcome = kept.keepMap(version, file, map, Date.now(), most)
    await this.#wakeToForget()
    return outcome
  }

  /** What it uses of what it may. */
  uses() {
    return this.#ledger.kept()?.uses(Date.now()) ?? null
  }

  tellSources(text: string) {
    return this.#ledger.kept()?.tellSources(text) ?? null
  }

  errors(chosen: Chosen, time: Stretches, asked: FaultsAsked) {
    return this.#ledger.kept()?.logs.errors(chosen, time, asked, Date.now()) ?? null
  }

  /** How many things go wrong that came since. */
  openSince(since: number) {
    return this.#ledger.kept()?.logs.openSince(since, Date.now()) ?? null
  }

  /** One thing that goes wrong, with its lines. */
  fault(number: number, looked: FaultLookedAt) {
    return this.#ledger.kept()?.fault(number, looked, Date.now()) ?? null
  }

  lines(chosen: Chosen, time: Stretches, asked: LogQuestion) {
    return this.#ledger.kept()?.logs.lines(chosen, time, asked, Date.now()) ?? null
  }

  line(number: number, around: AroundAsked) {
    return this.#ledger.kept()?.logs.lineSeen(number, around, Date.now()) ?? null
  }

  /** Does what a person decided. */
  decide(decided: Decided) {
    const kept = this.#ledger.kept()
    const outcome = kept && Decision.carryOut(kept, decided, Date.now())
    this.ctx.waitUntil(this.#tell())
    return outcome
  }

  /** Does what an agent says with a task. */
  act(about: AboutTask, says: AgentSays) {
    const kept = this.#ledger.kept()
    return kept && AgentAct.carryOut(kept, about, says, Date.now())
  }

  /** Keeps what somebody reported. Its picture has to be forgotten one day. */
  async takeReport(text: string, most: number) {
    const outcome = this.#ledger.kept()?.takeReport(text, Date.now(), most) ?? null
    if (outcome === null || !('number' in outcome)) return outcome

    await this.#wakeToForget()
    if (outcome.toTell) this.ctx.waitUntil(this.#tell())
    return outcome
  }

  /** What one reporter reads of all that they wrote. */
  reportsOf(reporter: string, project: string) {
    return this.#ledger.kept()?.reportsOf(reporter, project) ?? null
  }

  reportNews(reporter: string, since: number) {
    return this.#ledger.kept()?.reports.newsFor(reporter, since) ?? null
  }

  reportPicture(number: number, nth: number, reporter: string | null) {
    return this.#ledger.kept()?.reports.picture(number, nth, reporter) ?? null
  }

  starReport(number: number, text: string) {
    return this.#ledger.kept()?.reports.star(number, text, Date.now()) ?? null
  }

  forgetReporter(reporter: string) {
    return this.#ledger.kept()?.reports.forgetReporter(reporter) ?? null
  }

  report(number: number) {
    return this.#ledger.kept()?.report(number) ?? null
  }

  reports(asked: ReportsAsked) {
    return this.#ledger.kept()?.reports.list(asked) ?? null
  }

  /** Keeps what somebody wrote about their work. */
  takeNote(text: string, most: number) {
    return this.#ledger.kept()?.notes.take(text, Date.now(), most) ?? null
  }

  nameInNote(number: number, text: string) {
    return this.#ledger.kept()?.notes.name(number, text) ?? null
  }

  takeBackNote(number: number) {
    return this.#ledger.kept()?.notes.takeBack(number, Date.now()) ?? null
  }

  note(number: number) {
    return this.#ledger.kept()?.notes.one(number) ?? null
  }

  notesAbout(about: Signal) {
    return this.#ledger.kept()?.notes.about(about) ?? null
  }

  lastNote() {
    return this.#ledger.kept()?.notes.last() ?? null
  }

  /** What was written on a day, and the repairs that came out on it. */
  dayOfNotes(asked: DayAsked) {
    return this.#look(({ notes }) => notes.day(asked))
  }

  notesOfKind(kind: NoteKind, before: number, most: number) {
    return this.#ledger.kept()?.notes.ofKind(kind, before, most) ?? null
  }

  /** All that is kept of it, for its makers to take along. */
  asJson() {
    const pieces = this.#ledger.kept()?.asJson()
    return pieces === undefined ? null : streamOf(pieces, note)
  }

  /** Leaves nothing of it, once nobody can take it back any more. */
  async empty() {
    await this.ctx.storage.deleteAll()
  }

  /** What is open. */
  queue() {
    const kept = this.#ledger.kept()
    return kept && kept.atOnce(() => kept.queue(Date.now()))
  }

  /** A fact by its address. */
  fact(fact: FactAt) {
    return this.#look((kept, now) => kept.fact(fact, now))
  }

  /** What its own page tells of what happened there, which says nothing of how it stands. */
  whatHappened() {
    const kept = this.#ledger.kept()
    return kept && kept.atOnce(() => kept.whatHappened(Date.now()))
  }

  /**
   * All else that its own page tells. It is asked in one breath with what happened, and an answer only
   * leaves once nothing else is to be done. So that one goes first, or the page would wait for both.
   */
  async whole() {
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
    return this.#look((kept, now) => kept.project(now, MOST_ON_ITS_PAGE))
  }

  /** All that the page of what happens tells. */
  happenedThere(isByWeek: boolean) {
    const kept = this.#ledger.kept()
    return (
      kept &&
      kept.atOnce(() => kept.happenedThere(Date.now(), isByWeek ? 'by the week' : 'in one number'))
    )
  }

  /** All that is measured of it. */
  measured() {
    return this.#look(({ measured }, now) => measured.all(now))
  }

  measurement(path: string) {
    return this.#look(({ measured }, now) => measured.one(path, now))
  }

  /** All that is known of one of its problems. */
  problem(number: number) {
    return this.#look((kept, now) => kept.whole(number, now))
  }

  /** What it has by some words. */
  find(words: readonly string[], most: number) {
    return this.#ledger.kept()?.find(words, Date.now(), most) ?? null
  }

  /** What the first page tells of it. */
  news(since: number) {
    return this.#look((kept, now) => kept.news(since, now, MOST_OF_A_STATE))
  }

  /** What a page asks. The repairs are judged first, so it tells how they stand now. */
  #look<Told>(ask: (kept: Kept, now: number) => Told): Told | null {
    const kept = this.#ledger.kept()
    const now = Date.now()
    return (
      kept &&
      kept.atOnce(() => {
        kept.settle(now)
        return ask(kept, now)
      })
    )
  }

  async alarm() {
    if (this.#movedTo !== null) {
      await this.empty()
      return
    }
    await this.#forget()
    note({ level: 'info', what: 'whatever was 30 days old is forgotten' })
    await this.#tell()
  }

  /** Tells whoever listens of each new task, and goes on later when that did not work. */
  async #tell() {
    const kept = this.#ledger.kept()
    if (this.#isTelling || kept === null || kept.untold().length === 0) return

    this.#isTelling = true
    try {
      const news = {
        heard: () => this.#heard(),
        next: () => kept.untold()[0],
        told: ({ id }: NewTask) => kept.told(id, Date.now()),
      }
      const later = await Listener.tellAll(news, note, Date.now)
      if (later !== null) await this.#wakeBy(later)
    } finally {
      this.#isTelling = false
    }
  }

  /** Who hears of a new task now, and what this project is called. */
  async #heard() {
    const heard = await this.env.ACCOUNTS.getByName('all').heard(this.ctx.id.name ?? '')
    if (heard === null || heard.listener === null) return null

    const project = Address.nameOf(heard.account, heard.project)
    const listener = Listener.at(heard.listener, this.env.REFLEX_ADDRESS, fetch, Date.now)
    if (!('wrong' in listener)) return { project, listener }

    const why = listener.wrong
    note({ level: 'error', what: 'nobody can be told of a new task', project, why })
    return null
  }

  /** Wakes it at this moment, or sooner when something else has to be done before that. */
  async #wakeBy(moment: number) {
    const before = (await this.ctx.storage.getAlarm()) ?? moment
    await this.ctx.storage.setAlarm(Math.min(before, moment))
  }

  /** Sees to it that what has to be forgotten is, also when no message ever comes again. */
  async #wakeToForget() {
    if ((await this.ctx.storage.getAlarm()) === null) await this.#forget()
  }

  /** Gives up the oldest days of lines until the rest has room. */
  #makeRoom() {
    while (this.ctx.storage.sql.databaseSize > this.#lines.mostBytes) {
      const day = this.#ledger.kept()?.logs.giveUpOldest() ?? null
      if (day === null) return

      const why = new Date(day).toISOString().slice(0, 10)
      note({ level: 'warn', what: 'a day of log lines went for want of room', why })
    }
  }

  /** At least once a day, for a log line can be old already when it comes. */
  async #forget() {
    const now = Date.now()
    const next = this.#ledger.kept()?.sweep(now) ?? null
    this.#makeRoom()
    if (next !== null) await this.#wakeBy(Math.min(next, now + DAY))
  }
}
