import { Sessions, type Account } from '@reflex/sign-in'
import { DurableObject } from 'cloudflare:workers'
import type { Env } from './env.ts'
import { sqlOf } from './sql-of.ts'

/** Every browser that is signed in: docs/specs/013-signing-in/signing-in.md, "A session". */
export class SignedIn extends DurableObject<Env> {
  readonly #sessions = Sessions.on(sqlOf(this.ctx.storage))

  begin(account: Account, now: number) {
    return this.#sessions.begin(account, now)
  }

  whoHas(token: string, now: number) {
    return this.#sessions.whoHas(token, now)
  }

  passFor(token: string, now: number) {
    return this.#sessions.passFor(token, now)
  }

  takePass(pass: string, now: number) {
    return this.#sessions.takePass(pass, now)
  }

  endBrowserOf(token: string) {
    return this.#sessions.endBrowserOf(token)
  }

  endAllOf(number: number) {
    return this.#sessions.endAllOf(number)
  }
}
