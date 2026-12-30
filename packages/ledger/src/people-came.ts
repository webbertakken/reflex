import { Course, Day } from '@reflex/counting'
import type { Vocabulary } from '@reflex/messages'
import { courseOf } from './course-of-moments.ts'
import { Runs } from './runs.ts'
import type { Sql } from './sql.ts'
import { Visitors } from './visitors.ts'

const HOUR = 3_600_000
const IN_A_DAY = 24
const IN_A_WEEK = 7

/** Who came to a site: its visitors where its makers tell those apart, and its visits otherwise. */
export type PeopleCame = {
  readonly counts: 'visitors' | 'visits'
  readonly course: Course
}

/** A year in one number costs less to work out than one by the week. */
export type YearTold = 'by the week' | 'in one number'

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/**
 * Visitors are told apart by the day alone, so within a day they came as their visits did.
 * Over several days each of them counts once a day.
 */
const visitorsBy = (
  visits: Course,
  /** How many different ones came on the day of so long ago. */
  on: (daysAgo: number) => number,
  now: number,
): Course => {
  const running = Math.floor(now / HOUR) % IN_A_DAY
  const inOneVisit = (daysAgo: number): number => {
    const came = Number(visits.days.at(-1 - daysAgo))
    return came === 0 ? 0 : on(daysAgo) / came
  }
  const until = (daysAgo: keyof Course['untilHour']): number =>
    visits.untilHour[daysAgo] * inOneVisit(daysAgo)
  const weeks = Array.from({ length: Course.weeks }, (_, nth) =>
    sumOf(
      Array.from({ length: IN_A_WEEK }, (__, day) =>
        on(IN_A_WEEK * (Course.weeks - 1 - nth) + day),
      ),
    ),
  )
  return {
    days: visits.days.map((_, nth) => on(visits.days.length - 1 - nth)),
    untilHour: { 0: until(0), 1: until(1), 7: until(7), 30: until(30) },
    hours: visits.hours.map((count, nth) => {
      const hoursAgo = visits.hours.length - 1 - nth
      return count * inOneVisit(Math.ceil((hoursAgo - running) / IN_A_DAY))
    }),
    year: visits.year.length === 1 ? [sumOf(weeks)] : weeks,
  }
}

export const PeopleCame = {
  in: (sql: Sql, { users, events }: Vocabulary) => {
    const runs = Runs.in(sql)

    /** A visit is a run in a browser. */
    const visitsUntil = (now: number, year: YearTold): Course => {
      const today = Day.of(new Date(now))
      const yearBegan = Day.begins(today + 1 - IN_A_WEEK * Course.weeks)
      if (year === 'by the week') return courseOf(runs.byPeopleSince('browser', yearBegan), now)

      const lately = runs.byPeopleSince('browser', Day.begins(today + 1 - Course.days))
      const inYear = runs.during('browser', { from: yearBegan, to: Day.begins(today + 1) }).person
      return { ...courseOf(lately, now), year: [inYear] }
    }

    return {
      /** Null of a project that tells no pages. */
      until: (now: number, year: YearTold): PeopleCame | null => {
        if (events['visit']?.['page'] === undefined) return null

        const visits = visitsUntil(now, year)
        if (users !== 'visitors') return { counts: 'visits', course: visits }

        const today = Day.of(new Date(now))
        const each = Visitors.in(sql).eachDay({
          from: today + 1 - IN_A_WEEK * Course.weeks,
          to: today + 1,
        })
        const on = (daysAgo: number): number => each.get(today - daysAgo) ?? 0
        return { counts: 'visitors', course: visitorsBy(visits, on, now) }
      },
    }
  },
} as const
