import type { Clock } from './clock.ts'
import { WITHIN, type LinesAsked, type LinesTime, type Within } from './lines-asked.ts'
import { LinesQuery } from './lines-query.ts'

const DAY = 86_400_000

/** The time that a page of lines or of faults is about, and how somebody gets another. */
export type LinesWhen = {
  /** As in `the last 24 hours`. */
  readonly time: string
  /** As in `in the last 24 hours` and `from 08:00 to 09:00`. */
  readonly during: string
  /** The same for a time that somebody made up, as in `08:00 to 09:00`. Null for all others. */
  readonly range: string | null
  readonly times: readonly { readonly name: Within; readonly isOn: boolean; readonly to: string }[]
  /** When each quarter of the strip begins, and when the last one ends. */
  readonly edges: readonly string[]
}

type Setting = {
  readonly asked: Pick<LinesAsked, 'until'>
  readonly time: LinesTime
  readonly query: LinesQuery
  readonly clock: Clock
}

/** When a column of the strip begins, and where that time alone is read. */
export type ColumnAt = { readonly begins: string; readonly to: string }

/** From one moment to another, with the day of each unless that is clear. */
export const fromTo = (since: number, until: number, clock: Clock): string => {
  const [from, to, today] = [since, until, clock.now].map(clock.day)
  const isToday = from === to && to === today
  return `${(isToday ? clock.time : clock.hour)(since)} to ${(from === to ? clock.time : clock.hour)(until)}`
}

const beginOf = ({ since, stretch }: LinesTime, nth: number): number => since + nth * stretch

const isShort = ({ stretch, many }: LinesTime): boolean => stretch * many <= DAY

const calledOf = (
  { within, since }: LinesTime,
  until: number,
  clock: Clock,
): Pick<LinesWhen, 'time' | 'during' | 'range'> => {
  if (within === null) {
    const range = fromTo(since, Math.min(until, clock.now), clock)
    return { time: range, during: `from ${range}`, range }
  }
  const time = `the last ${WITHIN[within].says}`
  return { time, during: `in ${time}`, range: null }
}

export const LinesWhen = {
  of: ({ asked, time, query, clock }: Setting): LinesWhen => {
    const { written, without, withOne } = LinesQuery
    const said = isShort(time) ? clock.time : clock.moment
    const end = beginOf(time, time.many)
    return {
      ...calledOf(time, asked.until ?? clock.now, clock),
      times: (['15m', '1h', '24h', '7d', '30d'] as const).map((name) => ({
        name,
        isOn: time.within === name,
        to: written(withOne(without(query, 'since', 'until'), 'within', name)),
      })),
      edges: [
        ...[0, 1, 2, 3].map((nth) => said(beginOf(time, Math.floor((nth * time.many) / 4)))),
        end > clock.now ? 'now' : said(end),
      ],
    }
  },

  column: ({ time, query, clock }: Setting, nth: number): ColumnAt => {
    const [from, to] = [beginOf(time, nth), beginOf(time, nth + 1)]
    return {
      begins: (isShort(time) ? clock.time : clock.hour)(from),
      to: LinesQuery.written([
        ...LinesQuery.without(query, 'within', 'since', 'until'),
        ['since', new Date(from).toISOString()],
        ['until', new Date(to).toISOString()],
      ]),
    }
  },
} as const
