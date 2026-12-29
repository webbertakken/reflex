import { Day, ProjectEvent, type Period } from '@reflex/counting'
import { Called, type CalledGroup, type Vocabulary } from '@reflex/messages'
import type { NamesOfEvents } from './names-of-events.ts'
import { Column, type Sql } from './sql.ts'
import type { Users } from './users.ts'

const HOUR = 3_600_000

/** How many hours the beat goes back, of which the running one is the last. */
const HOURS = 24

/** How many days the count goes back. */
const DAYS = 14

/** What a project is there for, in one number: docs/specs/006-counting/pulse.md. */
export type Vital = {
  /** Who came, or the first group of the makers by its name. */
  readonly counts: Vocabulary['users'] | { readonly group: string }
  /**
   * The count of each day, or of each month of repositories, that was seen whole, and of the running
   * one. It is null where there were too many to tell.
   */
  readonly each: readonly (number | null)[]
  /** What the day before had brought by this hour, or null when nobody can tell. */
  readonly byNow: number | null
}

/** How a project lives: how much of it there is, and what went wrong by the hour. */
export type Pulse = {
  readonly vital: Vital
  /** When the first hour of the beat began. */
  readonly from: number
  readonly ran: readonly number[]
  /** The errors that somebody is to repair. */
  readonly errors: readonly number[]
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** Totals of a stretch less those of the one before it, by the hour in which it began. */
const byHour = (from: number, rows: readonly { began: number; count: number }[]) => {
  const counts = Map.groupBy(rows, ({ began }) => Math.floor((began - from) / HOUR))
  return Array.from({ length: HOURS }, (_, hour) =>
    sumOf((counts.get(hour) ?? []).map(({ count }) => count)),
  )
}

export const Pulse = {
  in: (
    sql: Sql,
    { users: counted, events }: Vocabulary,
    users: ReturnType<typeof Users.in>,
    names: ReturnType<typeof NamesOfEvents.in>,
  ) => {
    // Of old versions there are many, so those that were heard lately lead to their hours.
    const ranSince = (from: number): readonly number[] =>
      byHour(
        from,
        sql
          .run(
            `SELECT began, person + pipeline + agent - coalesce(
              lag(person + pipeline + agent) OVER (PARTITION BY runs.place, version ORDER BY began),
              (SELECT person + pipeline + agent FROM runs AS older
                WHERE older.place = runs.place AND older.version = runs.version AND older.began < ?1
                ORDER BY older.began DESC LIMIT 1), 0) AS count
            FROM versions CROSS JOIN runs ON runs.place = versions.place AND version = name AND began >= ?1
            WHERE heard >= ?1`,
            from,
          )
          .map((row) => ({
            began: Column.number(row, 'began'),
            count: Column.number(row, 'count'),
          })),
      )

    const errorsSince = (from: number, isToRepair: (problem: number) => boolean) =>
      byHour(
        from,
        sql
          .run(
            `SELECT problem, began, came - coalesce(
              lag(came) OVER (PARTITION BY problem, version ORDER BY began),
              (SELECT came FROM errors AS older
                WHERE older.problem = errors.problem AND older.version = errors.version
                  AND older.began < ?1
                ORDER BY older.began DESC LIMIT 1), 0) AS count
            FROM errors INDEXED BY errors_by_age WHERE began >= ?1`,
            from,
          )
          .filter((row) => isToRepair(Column.number(row, 'problem')))
          .map((row) => ({
            began: Column.number(row, 'began'),
            count: Column.number(row, 'count'),
          })),
      )

    /** The running day and those before it that were seen whole, the first one first. */
    const wholeDays = (now: number): readonly Day[] => {
      const today = Day.of(new Date(now))
      const before = Array.from({ length: DAYS - 1 }, (_, nth) => today - DAYS + 1 + nth)
      return [...before.filter((day) => users.isWhole({ day }, now)), today]
    }

    const ofGroup = ({ name, total }: CalledGroup, now: number): Vital => {
      const [days, today] = [wholeDays(now), Day.of(new Date(now))]
      const those = JSON.stringify(
        total.map(([category, action, type = '']) => JSON.stringify([category, action, type])),
      )
      const isAmong = `json_array(category, action, type) IN (SELECT value FROM json_each(?1))`
      const counts = new Map(
        sql
          .run(
            `SELECT day, sum(person + pipeline + agent) AS count FROM events
            WHERE day >= ?2 AND ${isAmong} GROUP BY day`,
            those,
            today - DAYS + 1,
          )
          .map((row) => [Column.number(row, 'day'), Column.number(row, 'count')]),
      )
      // What came at this hour or later on that day is not among what it had brought by now.
      const later = sql
        .run(
          `SELECT day_before.count - coalesce(earlier.count, 0) AS count FROM
            (SELECT category, action, type, person + pipeline + agent AS count FROM events
              WHERE day = ?2 AND ${isAmong}) AS day_before
          JOIN (SELECT category, action, type, min(hour), person + pipeline + agent AS count
            FROM earlier WHERE day = ?2 AND hour >= ?3 GROUP BY category, action, type) AS earlier
          USING (category, action, type)`,
          those,
          today - 1,
          Math.floor(now / HOUR) % HOURS,
        )
        .map((row) => Column.number(row, 'count'))
      const before = counts.get(today - 1) ?? 0
      return {
        counts: { group: name },
        each: days.map((day) => counts.get(day) ?? 0),
        byNow: days.length < 2 ? null : before - sumOf(later),
      }
    }

    const soFar = (period: Period): number | null => {
      const count = users.soFar(period, counted)
      return count === null ? null : Math.round(count)
    }

    const ofRepositories = (now: number): Vital => {
      const month = Day.month(Day.of(new Date(now)))
      const before = users.isWhole({ month: month - 1 }, now) ? [month - 1] : []
      return {
        counts: 'repositories',
        each: [...before, month].map((one) => soFar({ month: one })),
        byNow: null,
      }
    }

    const vital = (now: number): Vital => {
      if (counted === 'repositories') return ofRepositories(now)
      const called = names.all()
      const [first] =
        called.groups.length === 0 ? [] : Called.by(called).groups(ProjectEvent.all(events))
      return counted === 'visits' && first !== undefined
        ? ofGroup(first, now)
        : { counts: counted, each: wholeDays(now).map((day) => soFar({ day })), byNow: null }
    }

    return {
      of: (now: number, isToRepair: (problem: number) => boolean): Pulse => {
        const from = now - (now % HOUR) - (HOURS - 1) * HOUR
        return {
          vital: vital(now),
          from,
          ran: ranSince(from),
          errors: errorsSince(from, isToRepair),
        }
      },
    }
  },
} as const
