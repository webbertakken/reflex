import { Clock, TaskTold } from '@reflex/handover'
import type { NewTask } from '@reflex/ledger'
import type { Noted } from '@reflex/strangers'

/** How long a listener may take to answer. */
const PATIENCE = 10_000

const MINUTE = 60_000
const HOUR = 60 * MINUTE

export type Listener = {
  /** Tells of a new task, and says why that did not work, or null when it did. */
  readonly tell: (project: string, task: NewTask) => Promise<string | null>
}

/** The address that somebody named, and what the tasks that go there are signed with. */
type Named = { readonly address: string; readonly secret: string }

/** The bytes of a secret as Standard Webhooks writes it. */
const bytesIn = (secret: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.fromBase64(secret.replace(/^whsec_/, ''))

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
  /** Whoever listens at this address, or why nobody can be told. `ownAddress` is where this Reflex is reached. */
  at: (
    { address, secret }: Named,
    ownAddress: string | undefined,
    ask: (request: Request) => Promise<Response>,
    now: () => number,
  ): Listener | { readonly wrong: string } => {
    const own = URL.parse(ownAddress ?? '')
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
          'webhook-signature': `v1,${await signatureOf(`${id}.${seconds}.${body}`, bytesIn(secret))}`,
        }
        try {
          const signal = AbortSignal.timeout(PATIENCE)
          const answer = await ask(
            new Request(address, { method: 'POST', headers, body, redirect: 'manual', signal }),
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
