import { FindPage, type Decided } from '@reflex/handover'
import { Ledger, type FactAt, type LogQuestion, type NewTask } from '@reflex/ledger'
import type { Block } from '@reflex/spots'
import { note } from '@reflex/strangers'
import type { ActOfAgent } from '@reflex/tasks'
import { DurableObject } from 'cloudflare:workers'
import { AgentAct } from './agent-act.ts'
import { Decision } from './decision.ts'
import type { AboutTask } from './door.ts'
import type { Env } from './env.ts'
import { Listener } from './listener.ts'
import { sqlOf } from './sql-of.ts'

const DAY = 86_400_000

/** How many problems of each state the first page has room for, if they are all of one project. */
const MOST_OF_A_STATE = 4

/** The same of its own page. */
const MOST_ON_ITS_PAGE = 12

/**
 * One project, with a database of its own. It does one thing at a time, so no task is ever taken
 * twice. All that it knows is in its ledger, for it can be woken up anywhere, at any time.
 */
export class Project extends DurableObject<Env> {
  readonly #ledger = Ledger.open(sqlOf(this.ctx.storage), { atHome: this.env.AT_HOME === 'yes' })

  /** Whether it is telling somebody of a new task already. */
  #isTelling = false

  constructor(...[ctx, env]: ConstructorParameters<typeof DurableObject<Env>>) {
    super(ctx, env)
    const updated = this.#ledger.updated()
    if (updated === null) return

    const what = `its tables went from number ${updated.from} to ${updated.to}`
    note({ level: 'info', what, project: this.ctx.id.name ?? '' })
  }

  publish(text: string) {
    return this.#ledger.publish(text, Date.now())
  }

  async take(text: string) {
    const kept = this.#ledger.kept()
    if (kept === null) return null

    const outcome = kept.take(text, Date.now())
    if ('refused' in outcome) return outcome

    if (outcome.toForget) await this.#wakeToForget()
    if (outcome.unmapped !== null) {
      const what = 'no source map tells where an error arose'
      note({ level: 'warn', what, project: this.ctx.id.name ?? '', why: outcome.unmapped })
    }
    if (outcome.toTell) this.ctx.waitUntil(this.#tell())
    return outcome
  }

  /** Keeps what tells where a packed file of a version came from. */
  async keepMap(version: string, file: string, blocks: readonly Block[]) {
    const kept = this.#ledger.kept()
    if (kept === null) return null

    kept.keepMap(version, file, blocks, Date.now())
    await this.#wakeToForget()
    return { kept: true } as const
  }

  logs(asked: LogQuestion) {
    return this.#ledger.kept()?.logs(asked) ?? null
  }

  /** Does what a person decided. */
  decide(decided: Decided) {
    const kept = this.#ledger.kept()
    const outcome = kept && Decision.carryOut(kept, decided, Date.now())
    this.ctx.waitUntil(this.#tell())
    return outcome
  }

  /** Does what an agent says with a task. */
  act(about: AboutTask, act: ActOfAgent) {
    const kept = this.#ledger.kept()
    return kept && AgentAct.carryOut(kept, about, act, Date.now())
  }

  /** What is open. */
  queue() {
    return this.#ledger.kept()?.queue(Date.now()) ?? null
  }

  /** A fact by its address. Its repairs are judged first, as for the first page. */
  fact(fact: FactAt) {
    const now = Date.now()
    const kept = this.#ledger.kept()
    kept?.settle(now)
    return kept?.fact(fact, now) ?? null
  }

  /** All that its own page tells. Its repairs are judged first, as for the first page. */
  whole() {
    const now = Date.now()
    const kept = this.#ledger.kept()
    kept?.settle(now)
    return kept?.project(now, MOST_ON_ITS_PAGE) ?? null
  }

  /** All that is known of one of its problems. */
  problem(number: number) {
    const now = Date.now()
    const kept = this.#ledger.kept()
    kept?.settle(now)
    return kept?.whole(number, now) ?? null
  }

  /** What it has by some words. */
  find(words: readonly string[]) {
    return this.#ledger.kept()?.find(words, Date.now(), FindPage.most) ?? null
  }

  /** What the first page tells of it. Its repairs are judged first, so it tells how they stand now. */
  news(since: number) {
    const now = Date.now()
    const kept = this.#ledger.kept()
    kept?.settle(now)
    return kept?.news(since, now, MOST_OF_A_STATE) ?? null
  }

  async alarm() {
    await this.#forget()
    note({ level: 'info', what: 'whatever was 30 days old is forgotten' })
    await this.#tell()
  }

  /** Tells whoever listens of each new task, and goes on later when that did not work. */
  async #tell() {
    const kept = this.#ledger.kept()
    const listener = Listener.from(this.env, fetch, Date.now)
    if (this.#isTelling || kept === null || listener === null || kept.untold().length === 0) return

    const project = this.ctx.id.name ?? ''
    if ('wrong' in listener) {
      const why = listener.wrong
      note({ level: 'error', what: 'nobody can be told of a new task', project, why })
      return
    }

    this.#isTelling = true
    try {
      const news = {
        next: () => kept.untold()[0],
        told: ({ id }: NewTask) => kept.told(id, Date.now()),
      }
      const later = await Listener.tellAll(listener, project, news, note, Date.now)
      if (later !== null) await this.#wakeBy(later)
    } finally {
      this.#isTelling = false
    }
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

  /** At least once a day, for a log line can be old already when it comes. */
  async #forget() {
    const now = Date.now()
    const next = this.#ledger.kept()?.sweep(now) ?? null
    if (next !== null) await this.#wakeBy(Math.min(next, now + DAY))
  }
}
