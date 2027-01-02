import {
  DaybookPage,
  NotesOfKindPage,
  NoteTold,
  type Clock,
  type NotesList,
} from '@reflex/handover'
import type { DayAsked } from '@reflex/ledger'
import { PageHtml } from '@reflex/page'
import type { Reached } from './address.ts'
import { reachedBy, type Asked, type reaching } from './asked.ts'
import type { AskAll, InBothWays, Written } from './pages.ts'
import { say, wantsHtml } from './say.ts'

type Behind = {
  readonly reach: ReturnType<typeof reaching>
  readonly askAll: AskAll
  readonly inBothWays: InBothWays
}

/** The book of a project, and what stands behind it: a day, or a list of one kind. */
const WITHIN = /^days(?:\/(?<which>[^/]+))?$/
const OF_ALL = /^\/_\/days(?:\/(?<which>[^/]+))?$/

/** The projects that a page is about, of those that whoever asks may reach. */
const among = (project: string | null, asked: Asked) =>
  reachedBy(asked).filter(({ name }) => project === null || name === project)

/** What was written, a day at a time: docs/specs/017-daybook/daybook.md. */
export const DaybookPages = {
  of: ({ reach, askAll, inBothWays }: Behind) => {
    /** What each project says of a day. */
    const bookOf = async (date: string, days: DayAsked, reached: readonly Reached[]) => ({
      date,
      answers: await askAll(reached, (one) => one.dayOfNotes(days)),
    })

    /** The last day on which anybody wrote, or else today. */
    const lastDay = async (reached: readonly Reached[], clock: Clock): Promise<string> => {
      const answers = await askAll(reached, (one) => one.lastNote())
      const moments = answers.flatMap(({ said }) => (said === null ? [] : [said]))
      return clock.date(Math.max(...moments, moments.length === 0 ? clock.now : 0))
    }

    /** The book of that day. That of today tells which one it is, unless nobody wrote for a fortnight. */
    const lastBook = async (
      ofToday: Awaited<ReturnType<typeof bookOf>>,
      reached: readonly Reached[],
      clock: Clock,
    ) => {
      const said = ofToday.answers.map((one) => one.said)
      const last = DaybookPage.lastWritten(said, clock) ?? (await lastDay(reached, clock))
      const days = last === ofToday.date ? null : DaybookPage.days(last, clock)
      return days === null ? ofToday : bookOf(last, days, reached)
    }

    const list = (project: string | null, which: NotesList, asked: Asked): Promise<Response> =>
      inBothWays(asked, async ({ before }, clock): Promise<Written | null> => {
        const reached = among(project, asked)
        if (reached.length === 0) return null

        const until = before ?? clock.now + 1
        const answers = await askAll(reached, (one) =>
          one.notesOfKind(NotesOfKindPage.kindOf(which), until, NotesOfKindPage.asks),
        )
        const page = NotesOfKindPage.of(
          { project, list: which },
          answers.map(({ name, said }) => ({ project: name, notes: said })),
          clock,
        )
        return {
          text: () => NotesOfKindPage.text(page),
          html: (setting) => PageHtml.ofNotes(page, setting),
        }
      })

    const day = (project: string | null, which: string | null, asked: Asked): Promise<Response> =>
      inBothWays(asked, async ({ note, view }, clock): Promise<Written | null> => {
        const reached = among(project, asked)
        if (project !== null && reached.length === 0) return null
        const date = which ?? clock.date(clock.now)
        const days = DaybookPage.days(date, clock)
        if (days === null) return null

        const asItIs = await bookOf(date, days, reached)
        const book = which === null ? await lastBook(asItIs, reached, clock) : asItIs
        const page = DaybookPage.of(
          { project, date: book.date, view, note },
          book.answers.map(({ name, said }) => ({ project: name, day: said })),
          clock,
        )
        return {
          text: () => DaybookPage.text(page),
          html: (setting) => PageHtml.ofDaybook(page, setting),
        }
      })

    const at = (project: string | null, which: string | undefined, asked: Asked) =>
      which !== undefined && NotesOfKindPage.isOne(which)
        ? list(project, which, asked)
        : day(project, which ?? null, asked)

    return {
      /** One note as an agent reads it. A person reads it on its day. */
      one: (name: string, number: number, asked: Asked): Promise<Response> => {
        let opens: string | null = null
        const shown = inBothWays(asked, async (_, clock): Promise<Written | null> => {
          const found = await reach(name, asked)?.note(number)
          if (!found) return null
          const told = NoteTold.of(name, found, clock)
          opens = told.to
          const text = [NoteTold.warning, '', ...NoteTold.text(told)].join('\n')
          return { text: () => text, html: () => text }
        })
        return shown.then((answer) =>
          opens !== null && wantsHtml(asked.request)
            ? say(303, 'It stands on its day.', { location: opens })
            : answer,
        )
      },

      within: (within: string): ((name: string, asked: Asked) => Promise<Response>) | null => {
        const found = WITHIN.exec(within)
        return found && ((name, asked) => at(name, found.groups?.['which'], asked))
      },

      ofAll: (path: string): ((asked: Asked) => Promise<Response>) | null => {
        const found = OF_ALL.exec(path)
        return found && ((asked) => at(null, found.groups?.['which'], asked))
      },
    }
  },
} as const
