import type { AtFault } from '@reflex/handover'
import type { Noted } from '@reflex/strangers'
import type { Asked, reaching, SentBy } from './asked.ts'
import type { LinesPages } from './lines-pages.ts'
import { LinesQuestion } from './lines-question.ts'
import { LogText } from './log-text.ts'
import { noProject, onlyRead, say, tooLong } from './say.ts'

/** The names of a thousand sources, and more than that. */
const MOST_OF_SOURCES = 256 * 1024

type OfProject = (name: string, asked: Asked) => Promise<Response>

/** What lies behind this within a project is one of the things that go wrong in its log lines. */
const FAULT = /^errors\/(?<number>[1-9]\d{0,14})$/

type Behind = {
  readonly pages: ReturnType<typeof LinesPages.of>
  /** Does what a person decided of a fault. */
  readonly decision: (name: string, about: AtFault, asked: Asked) => Promise<Response>
  readonly reach: ReturnType<typeof reaching>
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly sentBy: SentBy
  readonly now: () => number
  readonly note: (noted: Noted) => void
}

/** What is asked and told of the log lines of a project, where they are kept: docs/specs/011-logs/logs.md. */
export const LinesDoor = {
  of: ({ pages, decision, reach, keyless, sentBy, now, note }: Behind) => {
    /** What the makers say of what writes the log lines of a project. */
    const sources = async (name: string, asked: Asked): Promise<Response> => {
      if (asked.request.method !== 'PUT') {
        return say(405, 'This takes which sources are lasting.', { allow: 'PUT' })
      }
      if (asked.maker === null) return keyless(asked)

      const sent = await sentBy(asked, MOST_OF_SOURCES)
      if (sent.words === null) return tooLong(MOST_OF_SOURCES, note)

      const outcome = await reach(name, sent)?.tellSources(sent.words)
      if (!outcome) return noProject()
      if ('refused' in outcome) {
        note({ level: 'warn', what: 'what was told of sources was refused', project: name })
        return say(400, outcome.refused)
      }

      note({ level: 'info', what: 'the sources of a project were told', project: name })
      return say(204, '')
    }

    const logs = async (name: string, asked: Asked): Promise<Response> => {
      if (asked.maker === null) return keyless(asked)
      const { searchParams } = asked.url
      const question = LinesQuestion.ofLines(searchParams)
      if ('refused' in question) return say(400, question.refused)

      const page = await reach(name, asked)?.logs(LogText.question(question.read, now()))
      return page ? say(200, LogText.of(page, searchParams)) : noProject()
    }

    const fault = (number: number): OfProject => {
      const about = { fault: number }
      return async (name, asked) => {
        const { method } = asked.request
        if (method === 'GET') return pages.fault(name, number, asked)
        return method === 'POST'
          ? decision(name, about, asked)
          : say(405, 'This takes what becomes of a fault.', { allow: 'GET, POST' })
      }
    }

    const byWord: ReadonlyMap<string, OfProject> = new Map([
      ['logs', onlyRead(logs)],
      ['errors', onlyRead(pages.errors)],
      ['sources', sources],
    ])

    return {
      /** What lies behind this within a project, or undefined when it is nothing of its lines. */
      within: (within: string): OfProject | undefined => {
        const number = FAULT.exec(within)?.groups?.['number']
        return number === undefined ? byWord.get(within) : fault(Number(number))
      },

      /** What has the lines of all projects on one page. */
      everywhere: [['/_/errors', (asked: Asked) => pages.errors(null, asked)]] as const,
    }
  },
} as const
