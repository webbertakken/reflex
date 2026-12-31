import type { TooMany } from '@reflex/ledger'
import type { Picture } from '@reflex/reports'
import type { Noted } from '@reflex/strangers'
import { Address, type Reached } from './address.ts'
import { reachedBy, type Asked, type SentBy } from './asked.ts'
import type { ProjectInside } from './project-inside.ts'
import { GUARDS, noProject, nothingChanged, nothingHere, say, tooLong } from './say.ts'

const KILOBYTE = 1024

/** A picture of 1 MB in base64, with 5,000 letters, 40 rows and 20 errors: docs/specs/016-reports/reports.md. */
const MOST_OF_A_REPORT = 2048 * KILOBYTE
/** 2,000 letters. */
const MOST_OF_STARS = 16 * KILOBYTE

/** What lies within a project under `reports`, but for one report itself, which its makers alone read. */
const WITHIN =
  /^reports(?:\/(?:(?<news>news)|(?<number>[1-9]\d{0,14})\/(?:(?<stars>stars)|(?:answers\/(?<nth>[1-9]\d{0,3})\/)?picture)))?$/

type Behind = {
  readonly project: (object: string) => ProjectInside
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly sentBy: SentBy
  readonly tooMany: (outcome: TooMany, name: string) => Response
  /** The list of all of them, for their makers. */
  readonly list: (name: string, asked: Asked) => Promise<Response>
  /** How long it is until tomorrow. */
  readonly secondsLeft: () => number
  readonly note: (noted: Noted) => void
}

/** Shows a picture that somebody sent, which may do nothing wherever it is opened. */
export const pictureOf = ({ type, bytes }: Picture): Response =>
  new Response(new Uint8Array(bytes), {
    headers: {
      ...GUARDS,
      'content-type': type,
      // A page asks for it again each minute, and it stays the same.
      'cache-control': 'private, max-age=3600',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  })

const json = (status: number, told: object): Response =>
  say(status, JSON.stringify(told), { 'content-type': 'application/json' })

const WHOSE = 'say of whom, by the id that the project knows them by: ?of=u_81f2'

/** The project, for its makers and for its sites. */
const reached = (name: string, asked: Asked): Reached | undefined => {
  const those = asked.site === null ? reachedBy(asked) : Address.reached([asked.site])
  return those.find((one) => one.name === name)
}

/** What the server of a project hands over and asks: docs/specs/016-reports/reports.md, "What the project asks". */
export const ReportsDoor = {
  of: ({ project, keyless, sentBy, tooMany, list, secondsLeft, note }: Behind) => {
    const take = async (name: string, asked: Asked): Promise<Response> => {
      const sent = await sentBy(asked, MOST_OF_A_REPORT)
      if (sent.words === null) return tooLong(MOST_OF_A_REPORT, note)

      const its = reached(name, sent)
      const outcome = its && (await project(its.object).takeReport(sent.words, its.most))
      if (!outcome) return noProject()
      if ('refused' in outcome) {
        note({ level: 'warn', what: 'a report was refused', project: name, why: outcome.refused })
        return say(400, outcome.refused)
      }
      if ('tooMany' in outcome) {
        if (outcome.tooMany !== 'of one reporter')
          return tooMany({ tooMany: outcome.tooMany }, name)
        note({ level: 'warn', what: 'one reporter sent more than one may today', project: name })
        return say(429, 'This reporter sent as many as one may today.', {
          'retry-after': `${secondsLeft()}`,
        })
      }
      const { number, isNew } = outcome
      if (isNew) note({ level: 'info', what: 'a report came', project: name })
      return json(isNew ? 201 : 200, { number })
    }

    const all = async (name: string, asked: Asked): Promise<Response> => {
      const { request, url } = asked
      if (request.method === 'POST') return take(name, asked)
      if (request.method !== 'GET' && request.method !== 'DELETE') {
        return say(405, 'This takes a report, and gives those of one reporter.', {
          allow: 'GET, POST, DELETE',
        })
      }
      const [its, of] = [reached(name, asked), url.searchParams.get('of')]
      if (its === undefined) return noProject()
      if (of === null && asked.maker !== null && request.method === 'GET') return list(name, asked)
      if (!of) return say(400, WHOSE)

      if (request.method === 'GET') {
        const seen = await project(its.object).reportsOf(of, name)
        return seen === null ? noProject() : json(200, seen)
      }
      const outcome = await project(its.object).forgetReporter(of)
      if (outcome === null) return noProject()
      note({ level: 'info', what: 'all of one reporter was taken away', project: name })
      return say(204, '')
    }

    const news = async (its: Reached, { url: { searchParams } }: Asked): Promise<Response> => {
      const [of, since] = [searchParams.get('of'), Date.parse(searchParams.get('since') ?? '')]
      if (!of) return say(400, WHOSE)
      if (Number.isNaN(since)) return say(400, 'say since when: &since=2026-12-31T09:00:00Z')

      const many = await project(its.object).reportNews(of, since)
      return many === null ? noProject() : json(200, { news: many })
    }

    const star = async (name: string, number: number, asked: Asked): Promise<Response> => {
      const sent = await sentBy(asked, MOST_OF_STARS)
      if (sent.words === null) return tooLong(MOST_OF_STARS, note)

      const its = reached(name, sent)
      const outcome = its && (await project(its.object).starReport(number, sent.words))
      if (!outcome) return nothingHere()
      if ('refused' in outcome) return nothingChanged(outcome)
      note({ level: 'info', what: 'a reporter gave stars to an answer', project: name })
      return say(204, '')
    }

    const picture = async (
      its: Reached,
      { number, nth }: { readonly number: number; readonly nth: number },
      { maker, url }: Asked,
    ): Promise<Response> => {
      const of = url.searchParams.get('of')
      if (!of && maker === null) return say(400, WHOSE)
      const found = await project(its.object).reportPicture(number, nth, of)
      return found === null ? nothingHere() : pictureOf(found)
    }

    /** What is there within a project, or null when it is nothing of this. */
    return (within: string): ((name: string, asked: Asked) => Promise<Response>) | null => {
      const found = WITHIN.exec(within)?.groups
      if (found === undefined) return null

      return async (name, asked) => {
        if (asked.maker === null && asked.site === null) return keyless(asked)
        const { news: isNews, number, stars, nth = '0' } = found
        if (number === undefined && isNews === undefined) return all(name, asked)

        const { method } = asked.request
        if (stars !== undefined) {
          return method === 'POST'
            ? star(name, Number(number), asked)
            : say(405, 'This takes the stars of a reporter.', { allow: 'POST' })
        }
        if (method !== 'GET') return say(405, 'This is only read here.', { allow: 'GET' })
        const its = reached(name, asked)
        if (its === undefined) return noProject()
        return isNews === undefined
          ? picture(its, { number: Number(number), nth: Number(nth) }, asked)
          : news(its, asked)
      }
    }
  },
} as const
