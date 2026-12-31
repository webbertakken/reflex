import { Day, VisitorCookie } from '@reflex/counting'
import { note, sentText, Strangers, type Noted } from '@reflex/strangers'
import type { Fetching } from '../fetching.ts'
import { leftOutIn } from '../left-out-in.ts'
import { PageMessage } from './page-message.ts'

/** As much as Reflex takes: docs/specs/009-sending/messages.md, "What is refused". */
const MOST_BYTES = 64 * 1024

const PATIENCE = 5000

/** A robot that says so. The phones named Cubot are none. */
const ROBOT = /(?<!cu)bot\b|crawler|spider/i

export type Site = {
  /** The address of the project at Reflex, such as `https://reflex.example/mona/harbour`. */
  readonly reflex: string
  /** The key of its account for sites. A Reflex at home needs none. */
  readonly key: string | null
  /** The path at which the site calls this. */
  readonly path?: string
  /** Whether another site shows this one in a frame, where a browser sends no ordinary cookie. */
  readonly isFramed?: boolean
  /** The path at which a browser asks for this, when a proxy between them asks for `path`. */
  readonly seenAt?: string
  /** How many requests one IP address may send in a minute, when not 60: for one that many share. */
  readonly mostAMinute?: number
  /** Where it writes down what was refused or lost, when not in the log of the server. */
  readonly note?: (noted: Noted) => void
  /** What takes a message to Reflex, when not the public road: that of a binding, in a Worker. */
  readonly fetch?: Fetching
}

/** All that is outside of this function. */
export type Around = {
  /** Node 22 and 24 may lose the time limit of a `Request`, so it is told beside the address. */
  readonly fetch: Fetching
  readonly now: () => number
  readonly strangers: Strangers
  readonly note: (noted: Noted) => void
  /** How many milliseconds Reflex has to answer. */
  readonly patience: number
}

/** The count is here and not in `of`, for a site may well call that again for each request. */
const around: Around = {
  fetch: (address, init) => fetch(address, init),
  now: Date.now,
  strangers: Strangers.count(Date.now),
  note,
  patience: PATIENCE,
}

const say = (status: number, words = '', headers: Record<string, string> = {}): Response =>
  new Response(words === '' ? null : words, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  })

/** There is nothing to say, but for what the browser is to keep. */
const keep = (setCookies: readonly string[]): Response => {
  const answer = say(204)
  for (const one of setCookies) answer.headers.append('set-cookie', one)
  return answer
}

/** Whether the page of another site asks. A browser too old to say so still tells its own host. */
const isFromElsewhere = ({ headers, url }: Request): boolean => {
  const from = headers.get('sec-fetch-site')
  if (from !== null) return from !== 'same-origin' && from !== 'none'

  const origin = headers.get('origin')
  return origin !== null && URL.parse(origin)?.host !== new URL(url).host
}

const isRobot = ({ headers }: Request): boolean => ROBOT.test(headers.get('user-agent') ?? '')

/**
 * The one address of a site that its pages talk to. It works out the words of a visit, and passes
 * on what it is told to Reflex, but never where that came from: docs/specs/009-sending/site.md.
 */
export const SmallAddress = {
  of: (
    {
      reflex,
      key,
      path = '/reflex',
      seenAt = path,
      isFramed = false,
      mostAMinute,
      note: writeDownThere,
      fetch: fetchThere,
    }: Site,
    { fetch: fetchHere, now, strangers, note: writeDownHere, patience }: Around = around,
  ) => {
    const writeDown = writeDownThere ?? writeDownHere
    const fetch = fetchThere ?? fetchHere
    const cookie = VisitorCookie.at(seenAt, { isFramed })

    const refused = (status: number, what: string, words: string, headers = {}): Response => {
      writeDown({ level: 'warn', what, ...(status === 400 && { why: words }) })
      return say(status, words, headers)
    }

    const notTaken = (why: string): Response => {
      writeDown({ level: 'error', what: 'Reflex did not take what a page told', why })
      return say(502, 'Reflex did not take this.')
    }

    /** Null when Reflex took it, and otherwise what to answer. */
    const passOn = async (message: object): Promise<Response | null> => {
      try {
        const answer = await fetch(reflex, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(key !== null && { authorization: `Bearer ${key}` }),
          },
          body: JSON.stringify(message),
          redirect: 'manual',
          signal: AbortSignal.timeout(patience),
        })
        const words = await answer.text()
        const why = leftOutIn(answer, words)
        if (why !== null) {
          writeDown({ level: 'warn', what: 'something of what a page told was left out', why })
        }
        if (answer.ok) return null
        if (answer.status === 400) return refused(400, 'what a page told was refused', words)
        return notTaken(`it answered ${answer.status}`)
      } catch (error) {
        return notTaken(String(error))
      }
    }

    const post = async (request: Request): Promise<Response> => {
      const text = await sentText(request, MOST_BYTES)
      if (text === null) return refused(413, 'a page told too much', 'This takes at most 64 KB.')

      const reading = PageMessage.read(text)
      if ('refused' in reading) return refused(400, 'what a page told was refused', reading.refused)

      const cookies = request.headers.get('cookie')
      if (cookie.isOff(cookies)) return keep(cookie.off)
      if (isRobot(request)) return say(204)

      const { visitor, ...told } = reading.read
      const isVisitor = visitor === true && told.by === 'person'
      const at = new Date(now())
      const visit = isVisitor ? cookie.visit(cookies, at) : null

      const instead = await passOn({
        place: 'browser',
        ...told,
        ...(visit && { visitor: { day: Day.toText(Day.of(at)), tells: visit.tells } }),
      })
      return instead ?? keep(visit?.setCookies ?? [])
    }

    const turn = async (request: Request): Promise<Response> => {
      const to = await sentText(request, MOST_BYTES)
      if (to === 'off') return keep(cookie.off)
      if (to !== 'on') return refused(400, 'the switch was refused', 'it has to be on or off')

      // Who is counted already keeps the dates.
      const isOff = cookie.isOff(request.headers.get('cookie'))
      return keep(isOff ? cookie.on : [])
    }

    const most = mostAMinute ?? strangers.mostAMinute

    const answer = (request: Request, from: string): Response | Promise<Response> => {
      if (new URL(request.url).pathname !== path) return say(404, 'There is nothing here.')

      const wait = strangers.waitOf(from, most)
      if (wait > 0)
        return refused(
          429,
          'one address sent more than there may be in a minute',
          `This takes ${most} requests a minute.`,
          { 'retry-after': `${wait}` },
        )
      if (isFromElsewhere(request))
        return refused(403, 'a page of another site asked', 'This is for the pages of this site.')

      if (request.method === 'POST') return post(request)
      if (request.method === 'PUT') return turn(request)
      if (request.method === 'GET')
        return say(200, cookie.isOff(request.headers.get('cookie')) ? 'off' : 'on')
      return say(405, 'This takes GET, POST and PUT.', { allow: 'GET, POST, PUT' })
    }

    /** Answers a request that came from this IP address. It never throws. */
    return async (request: Request, from: string): Promise<Response> => {
      try {
        return await answer(request, from)
      } catch (error) {
        writeDown({ level: 'error', what: 'something broke', why: String(error) })
        return say(500, 'Something broke.')
      }
    }
  },
} as const
