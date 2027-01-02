import type { Noted, Strangers } from '@reflex/strangers'
import { sentText } from '@reflex/strangers'
import type { AccountsInside } from './accounts-inside.ts'
import { Address, type OfProject } from './address.ts'
import { Front } from './front.ts'
import { KeysShown } from './keys-shown.ts'
import { Limits } from './limits.ts'
import { OWN_NAMES } from './own-names.ts'
import type { ProjectInside } from './project-inside.ts'
import type { Questions } from './questions.ts'
import type { Remembered } from './remembered.ts'
import { StillRenewing, WorkerIsOlder } from './same-code.ts'
import { askAgain, beingRenewed, noProject, say, taken, tooLong, wantsHtml } from './say.ts'
import type { SignIn } from './way-in.ts'
import { whyOf } from './why-of.ts'

/** How many bytes a message may have: docs/specs/009-sending/messages.md, "What is refused". */
const MOST = 64 * 1024
const MOST_WITH_LOGS = 1024 * 1024

/** Where the messages of a project go, and how many a month may. */
export type Taken = { readonly object: string; readonly most: number }

/** All that is behind the door. */
export type Inside = {
  /** Whether it listens to its own machine alone, and so asks nobody who they are. */
  readonly atHome: boolean
  /** Whether it keeps whole log lines, as one at home does whoever it asks. */
  readonly keepsLines: boolean
  /** What whoever runs this Reflex shows to open an account. It reads nothing of any. */
  readonly key: string | null
  /** How a person gets in, or null where only keys open anything. */
  readonly signIn: SignIn | null
  /** Who may reach what. Nothing is reached but by what this answers. */
  readonly accounts: AccountsInside
  /** Where messages went lately, and by which keys they came. */
  readonly places: Remembered<Taken>
  readonly keys: Remembered<readonly string[]>
  /** Counts what comes without a key. */
  readonly strangers: Strangers
  /** Counts how often each key and each session is shown that is none. */
  readonly guessers: Strangers
  /** Counts what each key and each session asks, for all of them ask one list. */
  readonly callers: Strangers
  /** Counts how often all that is kept of a project is taken along. */
  readonly exports: Strangers
  /** The origins of the software that may show a page in a frame. */
  readonly framedBy: readonly string[]
  readonly now: () => number
  /** The time zone of whoever reads, when they name none. */
  readonly zone: string
  /** The project that this object keeps. One that nothing names is never asked anything, or it would exist. */
  readonly project: (object: string, isOneOfSeveral?: boolean) => ProjectInside
  readonly note: (noted: Noted) => void
}

type Behind = Inside & {
  /** What answers all but a message. With its pages it is most of Reflex, so it is not there before it is needed. */
  readonly questions: () => Promise<Questions>
}

/** The way in to a Reflex, for projects, for their makers and for agents. */
export const Door = {
  of: ({ questions, ...inside }: Behind) => {
    const { atHome, keepsLines, accounts, places, framedBy, project, note } = inside
    const shown = KeysShown.of(inside)
    const limits = Limits.of(inside)

    const message = async (
      { account, project: its }: OfProject,
      request: Request,
      isKnown: boolean,
    ): Promise<Response> => {
      const most = keepsLines ? MOST_WITH_LOGS : MOST
      const words = await sentText(request, most)
      if (words === null) return tooLong(most, note)

      const name = Address.nameOf(account, its)
      let wait = 0
      const goesTo = await places.recall(name, async () => {
        wait = isKnown ? await limits.waitOfCaller(request) : 0
        return wait > 0 ? null : accounts.takes(account, its)
      })
      if (wait > 0) return limits.tooOften(wait)
      const outcome =
        goesTo &&
        (await project(goesTo.object).take(words, keepsLines ? Infinity : goesTo.most, isKnown))
      if (outcome === null) {
        note({ level: 'warn', what: 'a message came for a project that is not here' })
        return noProject()
      }
      if ('refused' in outcome) {
        note({
          level: 'warn',
          what: 'a message was refused',
          project: name,
          why: outcome.refused,
        })
        return say(400, outcome.refused)
      }
      if ('tooMany' in outcome) return limits.tooMany(outcome, name)
      if (outcome.unmapped !== null) {
        const what = 'no source map or no key tells where an error arose'
        note({ level: 'warn', what, project: name, why: outcome.unmapped })
      }
      return taken(outcome.leftOut, name, note)
    }

    const answer = async (request: Request): Promise<Response> => {
      const url = new URL(request.url)
      if (atHome && !OWN_NAMES.has(url.hostname)) {
        note({ level: 'warn', what: 'somebody asked by another name than its own' })
        return say(421, 'This Reflex is at home, and answers there alone.')
      }
      const address = Address.read(url.pathname, atHome)
      if (request.method === 'POST' && address?.project && address.within === null) {
        const { account, project: its } = address
        const isKnown = atHome || (await shown.isOf(account, its, request))
        return (
          limits.refusal(request, url, isKnown) ??
          message({ account, project: its }, request, isKnown)
        )
      }
      const wait = atHome ? 0 : await limits.waitOfCaller(request)
      if (wait > 0) return limits.tooOften(wait)
      return (await questions()).answer(request, url, address)
    }

    const brokenBy =
      (request: Request) =>
      (error: unknown): Response => {
        // The next Worker is as likely a new one, and this one waited for a second already.
        if (error instanceof WorkerIsOlder)
          return wantsHtml(request) ? beingRenewed(0) : askAgain(request)
        if (error instanceof StillRenewing) return beingRenewed()
        note({ level: 'error', what: 'something broke', why: whyOf(error) })
        return say(500, 'Something broke here. It is written down.')
      }

    /** What is refused in a few words is a page for somebody with a browser. */
    const answered = async (request: Request): Promise<Response> => {
      const answers = await answer(request).catch(brokenBy(request))
      return answers.status < 400 || !wantsHtml(request)
        ? answers
        : (await questions()).asPage(request, answers)
    }

    const behindFront = async (request: Request, front: Front): Promise<Response> => {
      const answers = await answered(Front.entering(request, front))
      return (await questions()).leaving(answers, front, framedBy)
    }

    return async (request: Request): Promise<Response> => {
      const front = Front.of(request)
      return front === null
        ? answered(request)
        : behindFront(request, front).catch(brokenBy(request))
    }
  },
} as const
