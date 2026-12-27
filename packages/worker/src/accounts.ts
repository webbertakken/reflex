import type { KeyOf } from '@reflex/accounts'
import type { Person } from '@reflex/sign-in'
import { DurableObject } from 'cloudflare:workers'
import { AccountsInside, type AccountChange } from './accounts-inside.ts'
import type { Env } from './env.ts'
import type { SettingUp } from './setting-up.ts'
import { sqlOf } from './sql-of.ts'

/** Everybody who may reach something here, and what: one object, asked once for each request. */
export class Accounts extends DurableObject<Env> {
  readonly #inside = AccountsInside.on(sqlOf(this.ctx.storage))

  atHome(now: number) {
    return this.#inside.atHome(now)
  }

  openedBy(digest: string, now: number) {
    return this.#inside.openedBy(digest, now)
  }

  takes(account: string, project: string) {
    return this.#inside.takes(account, project)
  }

  heard(object: string) {
    return this.#inside.heard(object)
  }

  enlist(account: string, project: string, now: number) {
    return this.#inside.enlist(account, project, now)
  }

  setUp(name: string, how: SettingUp, digests: Readonly<Record<KeyOf, string>>, now: number) {
    return this.#inside.setUp(name, how, digests, now)
  }

  whole(name: string, now: number) {
    return this.#inside.whole(name, now)
  }

  openOwn(name: string, person: Person, now: number) {
    return this.#inside.openOwn(name, person, now)
  }

  change(name: string, change: AccountChange, now: number) {
    return this.#inside.change(name, change, now)
  }

  comesIn(token: string, now: number) {
    return this.#inside.comesIn(token, now)
  }

  signIn(person: Person, mayOpen: boolean, now: number) {
    return this.#inside.signIn(person, mayOpen, now)
  }

  passFor(token: string, now: number) {
    return this.#inside.passFor(token, now)
  }

  takePass(pass: string, now: number) {
    return this.#inside.takePass(pass, now)
  }

  endBrowserOf(token: string) {
    return this.#inside.endBrowserOf(token)
  }

  endAllOf(number: number) {
    return this.#inside.endAllOf(number)
  }
}
