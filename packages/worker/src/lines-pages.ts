import {
  ErrorsPage,
  FaultPage,
  LinesTime,
  type Clock,
  type LinesAsked,
  type LinesSetting,
} from '@reflex/handover'
import { PageHtml } from '@reflex/page'
import type { Reading } from '@reflex/reading'
import type { Asked, reaching } from './asked.ts'
import { LinesQuestion } from './lines-question.ts'
import type { InBothWays } from './pages.ts'
import { say } from './say.ts'

type Behind = {
  readonly reach: ReturnType<typeof reaching>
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
  of: ({ reach, inBothWays }: Behind) => {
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

    /** What goes wrong in a project. */
    const errors = (name: string, asked: Asked): Promise<Response> =>
      askedFor(asked, LinesQuestion.ofFaults, async (read, query, clock) => {
        const { words, order, withAll } = read
        const time = LinesTime.of(read, clock.now)
        const wanted = { words, order, withAll, most: ErrorsPage.most }
        const found = await reach(name, asked)?.errors(chosenIn(read), stretchesOf(time), wanted)
        if (!found) return null

        const list = `/${name}/errors`
        const setting = { project: name, list, asked: read, time, query: [...query], clock }
        const page = ErrorsPage.of(setting, found)
        return {
          text: () => ErrorsPage.text(page),
          html: (of) => PageHtml.ofErrors(page, of),
        }
      })

    /** One fault of a project, with its lines. */
    const fault = (name: string, number: number, asked: Asked): Promise<Response> =>
      askedFor(asked, LinesQuestion.ofOneFault, async (read, query, clock) => {
        const { looked } = read
        const time = LinesTime.of(read.asked, clock.now)
        const seen = await reach(name, asked)?.fault(number, {
          chosen: chosenIn(read.asked),
          time: stretchesOf(time),
          which: looked.which,
          around: looked.around && {
            isWide: looked.around === 'every',
            before: looked.earlier,
            after: looked.later,
          },
        })
        if (!seen) return null

        const setting: LinesSetting = {
          project: name,
          list: `/${name}/errors`,
          asked: read.asked,
          time,
          query: LinesQuestion.ofItsList(query),
          clock,
        }
        const page = FaultPage.of(setting, seen, looked)
        return {
          text: () => FaultPage.text(page),
          html: (of) => PageHtml.ofFault(page, of),
        }
      })

    return { errors, fault }
  },
} as const
