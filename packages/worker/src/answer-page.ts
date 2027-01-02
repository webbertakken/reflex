import { Clock } from '@reflex/handover'
import { WayInHtml, type Files } from '@reflex/page'
import { cameFrom } from './came-from.ts'
import { wantsHtml } from './say.ts'

const SAYS: Readonly<Record<number, string>> = {
  400: 'That was not understood.',
  401: 'You are signed out.',
  403: 'That is not allowed.',
  404: 'There is nothing here.',
  405: 'That cannot be done here.',
  409: 'Nothing changed.',
  413: 'That was too much at once.',
  429: 'Too many requests.',
  500: 'Something broke here.',
  503: 'One moment.',
}

type Behind = {
  readonly atHome: boolean
  readonly files: Files
  /** What a page may do. */
  readonly bounds: () => Promise<string>
  readonly now: () => number
  readonly zone: string
}

type Way = { readonly to: string; readonly name: string }

const capital = (words: string): string => words.slice(0, 1).toUpperCase() + words.slice(1)

/**
 * What is answered in a few words is a page for somebody with a browser: what it means, and the ways
 * on. docs/specs/004-interface-design/pages.md, "Where nothing is".
 */
export const AnswerPage = {
  of: ({ atHome, files, bounds, now, zone }: Behind) => {
    const belowOf = (status: number, words: string): string => {
      if (status === 404) return 'Look at the address once more, for a letter may be missing.'
      if (status !== 500) {
        return capital(words.replace(/^Nothing changed: /, '').replace(/(?<=[^.])$/, '.'))
      }
      const moment = Clock.at(now(), zone).second(now())
      return `It was written down at ${moment}. Whoever runs this Reflex can find it by that time.`
    }

    const waysOf = (status: number, request: Request): readonly Way[] => {
      const url = new URL(request.url)
      const from = cameFrom(request, url, atHome)
      if (status === 401) {
        return [{ to: `/_/sign-in?${new URLSearchParams({ to: from })}`, name: 'Sign in again' }]
      }
      const isRead = request.method === 'GET'
      return [
        ...(isRead && status >= 429
          ? [{ to: `${url.pathname}${url.search}`, name: 'Try again' }]
          : []),
        ...(isRead && status === 400 ? [{ to: url.pathname, name: 'Open the page itself' }] : []),
        ...(from === '/' ? [] : [{ to: from, name: 'Go back' }]),
        { to: '/', name: 'All projects' },
      ]
    }

    return async (request: Request, answer: Response): Promise<Response> => {
      const isOfWords = answer.headers.get('content-type')?.startsWith('text/plain') === true
      if (answer.status < 400 || !isOfWords || !wantsHtml(request)) return answer

      const { status } = answer
      const headers = new Headers(answer.headers)
      headers.set('content-type', 'text/html; charset=utf-8')
      headers.set('content-security-policy', await bounds())
      headers.set('vary', 'accept')
      const page = WayInHtml.ofAnswer(
        {
          says: SAYS[status] ?? 'That did not work.',
          below: belowOf(status, await answer.text()),
          ways: waysOf(status, request),
        },
        files,
      )
      return new Response(page, { status, headers })
    }
  },
} as const
