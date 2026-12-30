import type { Noted } from '@reflex/strangers'
import { StillRenewing, WorkerIsOlder } from './same-code.ts'
import { askAgain, beingRenewed, say, wantsHtml } from './say.ts'
import { whyOf } from './why-of.ts'

type Setting = {
  /** Whether what still runs other code is thrown on, to somebody who knows who can answer. */
  readonly throwsRenewing: boolean
  readonly note: (noted: Noted) => void
}

/** What somebody is told whose request met other code, or something that broke. */
export const answerWhenBroken =
  ({ throwsRenewing, note }: Setting) =>
  (request: Request) =>
  (error: unknown): Response => {
    if (error instanceof StillRenewing) {
      if (throwsRenewing) throw error
      return error instanceof WorkerIsOlder && !wantsHtml(request)
        ? askAgain(request)
        : beingRenewed()
    }
    note({ level: 'error', what: 'something broke', why: whyOf(error) })
    return say(500, 'Something broke here. It is written down.')
  }
