import type { Noted } from '@reflex/strangers'
import { StillRenewing } from './same-code.ts'
import { whyOf } from './why-of.ts'

type Ways = {
  /** By the code of this Worker, without waiting. It throws what runs other code. */
  readonly atOnce: () => Promise<Response>
  /** The same, but it waits, and says at the end that a new version is being put in its place. */
  readonly patiently: () => Promise<Response>
  readonly note: (noted: Noted) => void
}

/** What an object of other code answers with its own, or null where that does not get there either. */
const drawnBy = async (
  { object }: StillRenewing,
  request: Request,
  note: Ways['note'],
): Promise<Response | null> => {
  try {
    const answer = await object.fetch(request)
    const isThere = answer.status !== 503
    const what = isThere
      ? 'an object of other code drew the page'
      : 'an object of other code could not draw the page yet'
    note({ level: 'info', what })
    return isThere ? answer : null
  } catch (error) {
    // It is cut off as it is renewed, and one from before it could draw knows nothing of pages.
    note({ level: 'warn', what: 'an object of other code drew no page', why: whyOf(error) })
    return null
  }
}

/**
 * For some time after a deploy a Worker and an object run other code than each other. Each has all of
 * Reflex in it, so whoever reads a page gets it from the object, by one code from beginning to end:
 * docs/specs/003-system-architecture/architecture.md, "While a new version comes".
 */
export const WhileRenewing = {
  answer: async (request: Request, { atOnce, patiently, note }: Ways): Promise<Response> => {
    // What changes something has a body, which can be read once, and is never done twice.
    if (request.method !== 'GET') return patiently()
    try {
      return await atOnce()
    } catch (error) {
      if (!(error instanceof StillRenewing)) throw error
      return (await drawnBy(error, request, note)) ?? patiently()
    }
  },
} as const
