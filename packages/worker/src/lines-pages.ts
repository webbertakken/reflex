import {
  ErrorsPage,
  FaultPage,
  LinesTime,
  type Clock,
  type LinesAsked,
  type LinesWhose,
} from '@reflex/handover'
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

const chosenIn = ({ levels, from, notFrom }: LinesAsked) => ({
  levels: levels.length === 0 ? ErrorsPage.usual : levels,
  from,
  notFrom,
})

const stretchesOf = ({ since, stretch, many }: LinesTime) => ({ since, stretch, many })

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
        const reached = reachedBy(asked).filter(({ name }) => project === null || name === project)
        if (reached.length === 0) return null

        const wanted = { words, order, withAll, most: ErrorsPage.most }
        const [projects, answers] = await Promise.all([
          projectsOf(asked, time.since),
          askAll(reached, (one) => one.errors(chosenIn(read), stretchesOf(time), wanted)),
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
          chosen: chosenIn(read),
          time: stretchesOf(time),
          which: looked.which,
          around: looked.around && {
            isWide: looked.around === 'every',
            before: looked.earlier,
            after: looked.later,
          },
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

    return { errors, fault }
  },
} as const
