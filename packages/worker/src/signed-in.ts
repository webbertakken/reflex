import { Sessions, type Account } from '@reflex/sign-in'
import { DurableObject } from 'cloudflare:workers'
import type { Env } from './env.ts'
import { sqlOf } from './sql-of.ts'

/** Every browser that is signed in: docs/specs/013-signing-in/signing-in.md, "A session". */
export class SignedIn extends DurableObject<Env> {
  readonly #sessions = Sessions.on(sqlOf(this.ctx.storage))

  begin(account: Account, now: number, seconds?: number) {
    return this.#sessions.begin(account, now, seconds)
  }

  whoHas(token: string, now: number) {
    return this.#sessions.whoHas(token, now)
  }

  end(token: string) {
    return this.#sessions.end(token)
  }

  endAllOf(number: number) {
    return this.#sessions.endAllOf(number)
  }
}
