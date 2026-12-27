import { Clock, TaskTold } from '@reflex/handover'
import type { NewTask } from '@reflex/ledger'
import type { Noted } from '@reflex/strangers'
import type { Env } from './env.ts'

/** How long a listener may take to answer. */
const PATIENCE = 10_000

const MINUTE = 60_000
const HOUR = 60 * MINUTE

export type Listener = {
  /** Tells of a new task, and says why that did not work, or null when it did. */
  readonly tell: (project: string, task: NewTask) => Promise<string | null>
}

type Told = Pick<Env, 'AT_HOME' | 'REFLEX_WEBHOOK' | 'REFLEX_WEBHOOK_SECRET' | 'REFLEX_ADDRESS'>

/** The bytes of a secret as Standard Webhooks writes it, or null for any other. */
const bytesIn = (secret: string): Uint8Array<ArrayBuffer> | null => {
  const [, base64] = secret.split(/^whsec_/)
  if (base64 === undefined) return null
  try {
    const bytes = Uint8Array.fromBase64(base64)
    return bytes.length >= 24 && bytes.length <= 64 ? bytes : null
  } catch {
    return null
  }
}

const signatureOf = async (signed: string, secret: Uint8Array<ArrayBuffer>): Promise<string> => {
  const algorithm = { name: 'HMAC', hash: 'SHA-256' }
  const key = await crypto.subtle.importKey('raw', secret, algorithm, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signed))
  return new Uint8Array(signature).toBase64()
}

/** What a project has to tell. */
export type News = {
  /** The first task that nobody was told of. */
  readonly next: () => NewTask | undefined
  readonly told: (task: NewTask) => void
}

/** When a task that could not be told is told again: ever later, and at last once an hour. */
const again = ({ put }: NewTask, now: number): number =>
  now + Math.min(HOUR, Math.max(MINUTE, now - put))

/** Whoever is told of each new task: docs/specs/008-tasks/tasks.md, "Whoever listens". */
export const Listener = {
  /** Null when nobody listens, or why nobody can be told. */
  from: (
    told: Told,
    ask: (request: Request) => Promise<Response>,
    now: () => number,
  ): Listener | { readonly wrong: string } | null => {
    if (!told.REFLEX_WEBHOOK) return null

    const [to, own] = [URL.parse(told.REFLEX_WEBHOOK), URL.parse(told.REFLEX_ADDRESS ?? '')]
    const secret = bytesIn(told.REFLEX_WEBHOOK_SECRET ?? '')
    if (told.AT_HOME === 'yes') return { wrong: 'nothing leaves a Reflex at home' }
    if (to?.protocol !== 'https:')
      return { wrong: 'REFLEX_WEBHOOK has to be an address with https' }
    if (secret === null) {
      return { wrong: 'REFLEX_WEBHOOK_SECRET has to be whsec_ and 24 to 64 bytes in base64' }
    }
    if (own === null) return { wrong: 'REFLEX_ADDRESS has to say where this Reflex is reached' }

    return {
      tell: async (project, task) => {
        const at = now()
        const said = TaskTold.of(project, task, Clock.at(at, 'UTC'))
        const link = new URL(`/${said.task}`, own).href
        const body = JSON.stringify({
          type: 'task.new',
          timestamp: new Date(task.put).toISOString(),
          data: { ...said, link },
        })
        const [id, seconds] = [`${project}-${task.id}-${task.put}`, Math.floor(at / 1000)]
        const headers = {
          'content-type': 'application/json',
          'webhook-id': id,
          'webhook-timestamp': `${seconds}`,
          'webhook-signature': `v1,${await signatureOf(`${id}.${seconds}.${body}`, secret)}`,
        }
        try {
          const signal = AbortSignal.timeout(PATIENCE)
          const answer = await ask(
            new Request(to, { method: 'POST', headers, body, redirect: 'manual', signal }),
          )
          return answer.ok ? null : `it answered ${answer.status}`
        } catch (error) {
          return String(error)
        }
      },
    }
  },

  /** Tells of all that is new, one after the other, and says when to go on, or null when all is told. */
  tellAll: async (
    { tell }: Listener,
    project: string,
    { next, told }: News,
    note: (noted: Noted) => void,
    now: () => number,
  ): Promise<number | null> => {
    for (let task = next(); task !== undefined; task = next()) {
      const why = await tell(project, task)
      if (why !== null) {
        note({ level: 'warn', what: 'whoever listens did not hear of a new task', project, why })
        return again(task, now())
      }
      told(task)
      note({ level: 'info', what: 'whoever listens was told of a new task', project })
    }
    return null
  },
} as const
