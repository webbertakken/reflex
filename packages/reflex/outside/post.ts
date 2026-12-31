import type { Noted } from '@reflex/strangers'
import type { Fetching } from '../src/fetching.ts'
import { leftOutIn } from '../src/left-out-in.ts'

const PATIENCE = 5000

export type Reached = {
  readonly to: string
  readonly key: string | null
  /** Where the server writes down that Reflex did not take what it told, or left something out. */
  readonly note: (noted: Noted) => void
  /** What takes the message there, when not the `fetch` of the runtime. */
  readonly fetch?: Fetching | undefined
}

/** Sends a message of a server. It never throws, and what is lost stays lost. */
export const post = async (
  { to, key, note, fetch = globalThis.fetch }: Reached,
  message: string,
): Promise<void> => {
  const lost = (why: string): void =>
    note({ level: 'warn', what: 'Reflex did not take what this server told', why })

  try {
    const answer = await fetch(to, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(key !== null && { authorization: `Bearer ${key}` }),
      },
      body: message,
      redirect: 'manual',
      signal: AbortSignal.timeout(PATIENCE),
    })
    const words = await answer.text()
    if (!answer.ok) lost(answer.status === 400 ? words : `it answered ${answer.status}`)
    const why = leftOutIn(answer, words)
    if (why !== null)
      note({ level: 'warn', what: 'Reflex left out some of what this server told', why })
  } catch (error) {
    lost(String(error))
  }
}
