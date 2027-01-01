import type { Vocabulary } from '@reflex/messages'
import type { MessagesTaken, TooMany } from './messages-taken.ts'
import { Notes, type DayAsked, type DayKept, type NoteTaken, type RepairOut } from './notes.ts'
import type { ProblemNow, Refused, Repairs } from './repairs.ts'
import type { Sql } from './sql.ts'

/** What was written on a day, and the repairs that came out on it. */
export type DayWhole = Omit<DayKept, 'repairs'> & {
  readonly repairs: readonly (Omit<RepairOut, 'problem'> & { readonly problem: ProblemNow })[]
}

export type NoteAnswered = Omit<NoteTaken, 'offers'> & { readonly offers: readonly ProblemNow[] }

/** The notes of a project, with the problems that they stand beside: docs/specs/017-daybook/daybook.md. */
export const Daybook = {
  in: (
    sql: Sql,
    messages: ReturnType<typeof MessagesTaken.in>,
    { events }: Vocabulary,
    { find, get }: Pick<ReturnType<typeof Repairs.in>, 'find' | 'get'>,
  ) => {
    const isIn = (table: 'reports' | 'measurements', key: string, value: string | number) =>
      sql.run(`SELECT 1 FROM ${table} WHERE ${key} = ?`, value).length > 0

    const notes = Notes.in(sql, messages, {
      problem: (number) => find(number) !== null,
      report: (number) => isIn('reports', 'number', number),
      measurement: (path) => isIn('measurements', 'path', path),
      event: ([category = '', action = '']) => Object.hasOwn(events[category] ?? {}, action),
    })

    return {
      ...notes,

      take: (text: string, now: number, most = Infinity): NoteAnswered | Refused | TooMany => {
        const outcome = notes.take(text, now, most)
        return 'offers' in outcome ? { ...outcome, offers: outcome.offers.map(get) } : outcome
      },

      day: (asked: DayAsked): DayWhole => {
        const { repairs, ...day } = notes.day(asked)
        return { ...day, repairs: repairs.map((one) => ({ ...one, problem: get(one.problem) })) }
      },
    }
  },
} as const
