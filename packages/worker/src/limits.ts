import { Key } from '@reflex/accounts'
import type { TooMany } from '@reflex/ledger'
import { SessionCookie } from '@reflex/sign-in'
import type { Noted, Strangers } from '@reflex/strangers'
import { addressOf, keyIn } from './keys-shown.ts'
import { say } from './say.ts'

/** Whether a browser sends this from the page of another site. Whoever is no browser tells no origin. */
const isFromElsewhere = (request: Request, url: URL): boolean => {
  const origin = request.headers.get('origin')
  return origin !== null && origin !== url.origin
}

/** Until the next day begins, or the next month, in the time of UTC. */
export const secondsLeftOf = (what: TooMany['tooMany'], now: number): number => {
  const at = new Date(now)
  const [year, month, day] = [at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()]
  const next = what === 'today' ? Date.UTC(year, month, day + 1) : Date.UTC(year, month + 1)
  return Math.ceil((next - now) / 1000)
}

type Behind = {
  readonly strangers: Strangers
  readonly callers: Strangers
  readonly now: () => number
  readonly note: (noted: Noted) => void
}

/** What is refused whatever it says: too much of it, or from the page of another site. */
export const Limits = {
  of: ({ strangers, callers, now, note }: Behind) => {
    /** How long whoever shows this key or session has to wait, by what it is known as and never by itself. */
    const waitOfCaller = async (request: Request): Promise<number> => {
      const shown = keyIn(request) ?? SessionCookie.read(request.headers.get('cookie'))
      return shown === null ? 0 : callers.waitOf(await Key.digestOf(shown))
    }
    const tooOften = (wait: number): Response => {
      note({ level: 'warn', what: 'a key or a session asked more than it may in a minute' })
      return say(429, `This takes ${callers.mostAMinute} requests a minute with a key.`, {
        'retry-after': `${wait}`,
      })
    }

    const tooMany = ({ tooMany: when }: TooMany, name: string): Response => {
      const what = `a project told more than it may ${when}`
      note({ level: 'warn', what, project: name })
      return say(429, `This project told all that it may ${when}.`, {
        'retry-after': `${secondsLeftOf(when, now())}`,
      })
    }

    /** What nobody may, whatever it is: send more than there may be, or speak for another site. */
    const refusal = (request: Request, url: URL, isKnown: boolean): Response | null => {
      const wait = isKnown ? 0 : strangers.waitOf(addressOf(request))
      if (wait > 0) {
        note({ level: 'warn', what: 'a stranger sent more than there may be in a minute' })
        return say(429, `This takes ${strangers.mostAMinute} requests a minute without a key.`, {
          'retry-after': `${wait}`,
        })
      }
      if (request.method === 'GET' || !isFromElsewhere(request, url)) return null
      note({ level: 'warn', what: 'a page of another site spoke for a project' })
      return say(403, 'A page of another site may not speak for a project.')
    }

    return { waitOfCaller, tooOften, tooMany, refusal }
  },
} as const
