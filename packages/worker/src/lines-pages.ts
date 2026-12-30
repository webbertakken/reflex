import {
  ErrorsPage,
  FaultPage,
  LinePage,
  LinesPage,
  LinesTime,
  type Clock,
  type AroundLookedAt,
  type LinesAsked,
  type LinesWhose,
} from '@reflex/handover'
import type { Level } from '@reflex/lines'
import { PageHtml } from '@reflex/page'
import type { Reading } from '@reflex/reading'
import { reachedBy, type Asked, type reaching } from './asked.ts'
import { LinesQuestion } from './lines-question.ts'
import type { AskAll, InBothWays } from './pages.ts'
import { say } from './say.ts'

type Behind = {
  readonly reach: ReturnType<typeof reaching>
  readonly askAll: AskAll
  readonly inBothWays: InBothWays
}

/** Whether this is asked of a page as such, and not of what it is about. */
const isOfPage = ([key]: readonly [string, string]): boolean => key === 'as' || key === 'zone'

const chosenIn = ({ levels, from, notFrom }: LinesAsked, usual: readonly Level[]) => ({
  levels: levels.length === 0 ? usual : levels,
  from,
  notFrom,
})

const stretchesOf = ({ since, stretch, many }: LinesTime) => ({ since, stretch, many })

/** The projects that a page is about, of those that whoever asks may reach. */
const among = (project: string | null, asked: Asked) =>
  reachedBy(asked).filter(({ name }) => project === null || name === project)

const aroundIn = ({ around, earlier, later }: AroundLookedAt) =>
  around && { isWide: around === 'every', before: earlier, after: later }

/** The pages of log lines and of what goes wrong in them. Their addresses say more than those of any other. */
export const LinesPages = {
  of: ({ reach, askAll, inBothWays }: Behind) => {
    const askedFor = async <Read>(
      asked: Asked,
      read: (query: URLSearchParams) => Reading<Read>,
      write: (
        read: Read,
        query: URLSearchParams,
        clock: Clock,
      ) => ReturnType<Parameters<InBothWays>[1]>,
    ): Promise<Response> => {
      const all = [...asked.url.searchParams]
      const query = new URLSearchParams(all.filter((one) => !isOfPage(one)))
      const reading = read(query)
      if ('refused' in reading) return say(400, reading.refused)

      const url = new URL(asked.url)
      url.search = new URLSearchParams(all.filter(isOfPage)).toString()
      return inBothWays({ ...asked, url }, (_, clock) => write(reading.read, query, clock))
    }

    /** All that whoever asks may read, with how many faults are open in each. */
    const projectsOf = async (asked: Asked, since: number): Promise<LinesWhose['projects']> => {
      const answers = await askAll(reachedBy(asked), (one) => one.openSince(since))
      return answers.map(({ name, said }) => ({ name, open: said }))
    }

    /** What goes wrong in a project, or in all of them. */
    const errors = (project: string | null, asked: Asked): Promise<Response> =>
      askedFor(asked, LinesQuestion.ofFaults, async (read, query, clock) => {
        const { words, order, withAll } = read
        const time = LinesTime.of(read, clock.now)
        const reached = among(project, asked)
        if (reached.length === 0) return null

        const wanted = { words, order, withAll, most: ErrorsPage.most }
        const [projects, answers] = await Promise.all([
          projectsOf(asked, time.since),
          askAll(reached, (one) =>
            one.errors(chosenIn(read, ErrorsPage.usual), stretchesOf(time), wanted),
          ),
        ])
        const page = ErrorsPage.of(
          { project, projects, list: 'errors', asked: read, time, query: [...query], clock },
          {
            counted: answers.map(({ name, said }) => ({
              project: name,
              counted: said?.counted ?? null,
            })),
            found: answers.flatMap(({ name, said }) =>
              said === null ? [] : [{ project: name, found: said.found }],
            ),
          },
        )
        return {
          text: () => ErrorsPage.text(page),
          html: (of) => PageHtml.ofErrors(page, of),
        }
      })

    /** One fault of a project, with its lines. */
    const fault = (project: string, number: number, asked: Asked): Promise<Response> =>
      askedFor(asked, LinesQuestion.ofOneFault, async ({ asked: read, looked }, query, clock) => {
        const time = LinesTime.of(read, clock.now)
        const seen = await reach(project, asked)?.fault(number, {
          chosen: chosenIn(read, ErrorsPage.usual),
          time: stretchesOf(time),
          which: looked.which,
          around: aroundIn(looked),
        })
        if (!seen) return null

        const page = FaultPage.of(
          {
            project,
            projects: await projectsOf(asked, time.since),
            list: 'errors',
            asked: read,
            time,
            query: LinesQuestion.ofItsList(query),
            clock,
          },
          seen,
          looked,
        )
        return {
          text: () => FaultPage.text(page),
          html: (of) => PageHtml.ofFault(page, of),
        }
      })

    /** The log lines of a project, or of all of them. */
    const lines = (project: string | null, asked: Asked): Promise<Response> =>
      askedFor(asked, LinesQuestion.ofLines, async (read, query, clock) => {
        const time = LinesTime.of(read, clock.now)
        const reached = among(project, asked)
        if (reached.length === 0) return null

        const wanted = { ...read, since: time.since }
        const chosen = chosenIn(read, LinesPage.usual)
        const [projects, answers] = await Promise.all([
          projectsOf(asked, time.since),
          askAll(reached, (one) => one.lines(chosen, stretchesOf(time), wanted)),
        ])
        const page = LinesPage.of(
          { project, projects, list: 'logs', asked: read, time, query: [...query], clock },
          {
            counted: answers.map(({ name, said }) => ({
              project: name,
              counted: said?.counted ?? null,
            })),
            pages: answers.flatMap(({ name, said }) =>
              said === null ? [] : [{ project: name, page: said.page }],
            ),
            still: answers.flatMap(({ name, said }) =>
              said === null ? [] : [{ project: name, still: said.still }],
            ),
          },
        )
        return {
          text: () => LinesPage.text(page),
          html: (of) => PageHtml.ofLines(page, of),
        }
      })

    /** One line of a project. */
    const line = (project: string, number: number, asked: Asked): Promise<Response> =>
      askedFor(asked, LinesQuestion.ofOneLine, async ({ asked: read, looked }, query, clock) => {
        const time = LinesTime.of(read, clock.now)
        const seen = await reach(project, asked)?.line(number, {
          chosen: chosenIn(read, LinesPage.usual),
          time: stretchesOf(time),
          around: aroundIn(looked),
        })
        if (!seen) return null

        const page = LinePage.of(
          {
            project,
            projects: await projectsOf(asked, time.since),
            list: 'logs',
            asked: read,
            time,
            query: LinesQuestion.ofItsList(query),
            clock,
          },
          seen,
          looked,
        )
        return {
          text: () => LinePage.text(page),
          html: (of) => PageHtml.ofLine(page, of),
        }
      })

    return { errors, fault, lines, line }
  },
} as const
