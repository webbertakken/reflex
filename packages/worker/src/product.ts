import { FindPage, type Decided } from '@reflex/handover'
import { Ledger, type FactAt, type LogQuestion } from '@reflex/ledger'
import type { ActOfAgent } from '@reflex/tasks'
import { DurableObject } from 'cloudflare:workers'
import { AgentAct } from './agent-act.ts'
import { Decision } from './decision.ts'
import type { AboutTask } from './door.ts'
import type { Env } from './env.ts'
import { note } from './note.ts'
import { sqlOf } from './sql-of.ts'

const DAY = 86_400_000

/** How many problems of each state the first page has room for, if they are all of one product. */
const MOST_OF_A_STATE = 4

/** The same of its own page. */
const MOST_ON_ITS_PAGE = 12

/**
 * One product, with a database of its own. It does one thing at a time, so no task is ever taken
 * twice. All that it knows is in its ledger, for it can be woken up anywhere, at any time.
 */
export class Product extends DurableObject<Env> {
  readonly #ledger = Ledger.open(sqlOf(this.ctx.storage), { atHome: this.env.AT_HOME === 'yes' })

  publish(text: string) {
    return this.#ledger.publish(text, Date.now())
  }

  async take(text: string) {
    const kept = this.#ledger.kept()
    if (kept === null) return null

    const outcome = kept.take(text, Date.now())
    if ('counted' in outcome && outcome.toForget) await this.#wakeToForget()
    return outcome
  }

  logs(asked: LogQuestion) {
    return this.#ledger.kept()?.logs(asked) ?? null
  }

  /** Does what a person decided. */
  decide(decided: Decided) {
    const kept = this.#ledger.kept()
    return kept && Decision.carryOut(kept, decided, Date.now())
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
    return kept?.product(now, MOST_ON_ITS_PAGE) ?? null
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
  }

  /** Sees to it that what has to be forgotten is, also when no message ever comes again. */
  async #wakeToForget() {
    if ((await this.ctx.storage.getAlarm()) === null) await this.#forget()
  }

  /** At least once a day, for a log line can be old already when it comes. */
  async #forget() {
    const now = Date.now()
    const next = this.#ledger.kept()?.sweep(now) ?? null
    if (next !== null) await this.ctx.storage.setAlarm(Math.min(next, now + DAY))
  }
}
