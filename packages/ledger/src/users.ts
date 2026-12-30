import { Day, Period, Tally, Visitor } from '@reflex/counting'
import type { Vocabulary } from '@reflex/messages'
import { Repositories } from './repositories.ts'
import { Runs } from './runs.ts'
import type { Sql } from './sql.ts'
import { Visitors } from './visitors.ts'

/** Who used a project in a month, a week or a day. What cannot be told, or is not counted, is null. */
export type Used = {
  readonly by: number | null
  /** Those who were never here before; of repositories, those that were not seen in the month before. */
  readonly fresh: number | null
  /** The share of those of the one before who came again. */
  readonly cameBack: number | null
  /** Known of a month alone. */
  readonly threeMonths: number | null
}

export type UsedIn = Used & { readonly period: Period }

/** Who used a project over time, the newest first, and nothing but what was seen whole. */
export type UsedOverTime = {
  readonly months: readonly UsedIn[]
  readonly weeks: readonly UsedIn[]
  readonly days: readonly UsedIn[]
}

type Counted = Vocabulary['users']

/** How far back each goes: docs/specs/004-interface-design/pages.md, "The page of a project". */
const MOST = { months: 12, weeks: 8, days: 14 } as const

const NOTHING: Used = { by: null, fresh: null, cameBack: null, threeMonths: null }

const shareOf = (part: number | null, whole: number | null): number | null =>
  part === null || whole === null || whole === 0 ? null : part / whole

const nameOf = (period: Period): 'Day' | 'Week' | 'Month' => {
  if ('day' in period) return 'Day'
  return 'week' in period ? 'Week' : 'Month'
}

const isOver = (period: Period, now: number): boolean => Day.begins(Period.days(period).to) <= now

/** Answers who used a project, in the way in which its makers count them. */
export const Users = {
  in: (sql: Sql, began: number) => {
    const wasSeen = (period: Period): boolean => Day.begins(Period.days(period).from) >= began
    const { seenIn } = Repositories.in(sql, {})

    const visitors = (period: Period) => {
      const [told, name] = [Visitors.in(sql).during(Period.days(period)), nameOf(period)]
      const [fresh, returning] = [told(`${name}.New`), told(`${name}.Returning`)]
      const unique = Visitor.unique({ fresh, returning, regained: told(`${name}.Regained`) })
      return { unique, fresh, returning, inARow: told('ThreeMonthsInARow') }
    }

    const count = {
      repositories: (period: Period): Used => {
        if (!('month' in period)) return NOTHING

        const { month } = period
        const [now, before] = [seenIn(month), seenIn(month - 1)]
        const [by, stayed] = [Tally.repositories(now), Tally.inEvery([before, now])]
        return {
          by,
          fresh: by === null || stayed === null ? null : Math.max(by - stayed, 0),
          cameBack: shareOf(stayed, Tally.repositories(before)),
          threeMonths: Tally.inEvery([seenIn(month - 2), before, now]),
        }
      },
      visitors: (period: Period): Used => {
        const { unique, fresh, returning, inARow } = visitors(period)
        return {
          by: unique,
          fresh,
          cameBack: shareOf(returning, visitors(Period.before(period)).unique),
          threeMonths: 'month' in period ? inARow : null,
        }
      },
      visits: (period: Period): Used => {
        const { from, to } = Period.days(period)
        const span = { from: Day.begins(from), to: Day.begins(to) }
        return { ...NOTHING, by: Runs.in(sql).during('browser', span).person }
      },
    } as const satisfies Record<Counted, (period: Period) => Used>

    /** What was not seen whole, or is not over, would only tell too little. */
    const isWhole = (period: Period, now: number): boolean => wasSeen(period) && isOver(period, now)

    /** Whether any of it was seen by now, which does for whoever asks why something happened. */
    const isWithin = (period: Period, now: number): boolean => {
      const { from, to } = Period.days(period)
      return Day.begins(from) <= now && Day.begins(to) > began
    }

    /** Null for what is not whole. */
    const used = (period: Period, counted: Counted, now: number): Used | null => {
      if (!isWhole(period, now)) return null

      const { by, fresh, cameBack, threeMonths } = count[counted](period)
      const wasSeenBefore = wasSeen(Period.before(period))
      return {
        by,
        // A visitor knows that they are new, and a repository is new beside the month before alone.
        fresh: counted === 'visitors' || wasSeenBefore ? fresh : null,
        cameBack: wasSeenBefore ? cameBack : null,
        threeMonths: wasSeen(Period.before(period, 2)) ? threeMonths : null,
      }
    }

    /** Back to the first that cannot be told, for one that is missing in between would mislead. */
    const last = (newest: Period, most: number, counted: Counted, now: number): UsedIn[] => {
      const told: UsedIn[] = []
      for (let period = newest; told.length < most; period = Period.before(period)) {
        const found = used(period, counted, now)
        if (found === null || found.by === null) break
        told.push({ period, ...found })
      }
      return told
    }

    return {
      isWhole,
      isWithin,
      used,

      /** How many came in a time that is not over, or that was not seen from its beginning. */
      soFar: (period: Period, counted: Counted): number | null => count[counted](period).by,

      overTime: (counted: Counted, now: number): UsedOverTime => {
        const { month, week, day } = Period.overBefore(Day.of(new Date(now)))
        return {
          months: last(month, MOST.months, counted, now),
          weeks: last(week, MOST.weeks, counted, now),
          days: last(day, MOST.days, counted, now),
        }
      },
    }
  },
} as const
