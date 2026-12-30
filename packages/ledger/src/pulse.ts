import { Day, ProjectEvent, type Period } from '@reflex/counting'
import { Called, type CalledGroup, type Vocabulary } from '@reflex/messages'
import type { NamesOfEvents } from './names-of-events.ts'
import { Runs, type Span } from './runs.ts'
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
  readonly counts:
    | Vocabulary['users']
    | { readonly group: string; readonly called: CalledGroup['called'] }
  /**
   * The count of each day, or of each month of repositories, that was seen whole, and of the running
   * one. It is null where there were too many to tell.
   */
  readonly each: readonly (number | null)[]
  /**
   * What the 24 hours of the beat brought, and what those before them did where they were seen whole.
   * It is null of repositories, which are only told apart by the month.
   */
  readonly lately: {
    readonly now: number
    readonly before: number | null
    /** Visitors are told apart by the day, so how many came in some hours of it is worked out. */
    readonly isWorkedOut: boolean
  } | null
}

/** How a project lives: how much of it there is, and what went wrong by the hour. */
export type Pulse = {
  readonly vital: Vital
  /** When the first hour of the beat began. */
  readonly from: number
  readonly ran: readonly number[]
  /** The errors of problems that are open: nobody has repaired those yet. */
  readonly errors: readonly number[]
  /** The errors of problems that have their repair by now. */
  readonly mended: readonly number[]
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** The first of the 24 hours of which the running one is the last. */
const beganAt = (now: number): number => now - (now % HOUR) - (HOURS - 1) * HOUR

/** Totals of a stretch less those of the one before it, by the hour in which it began. */
const byHour = (from: number, rows: readonly { began: number; count: number }[]) => {
  const counts = Map.groupBy(rows, ({ began }) => Math.floor((began - from) / HOUR))
  return Array.from({ length: HOURS }, (_, hour) =>
    sumOf((counts.get(hour) ?? []).map(({ count }) => count)),
  )
}

/** Where a problem stands: nothing of one that is only counted is told. */
export type StandsNow = 'open' | 'mended' | 'only counted'

/** What its makers chose to be counted: who came, or the first group that says so. */
const chosenOf = (counted: Vocabulary['users'], groups: readonly CalledGroup[]) =>
  groups.find((group) => group.called !== null) ??
  // A sum of steps counts whoever went on once for each.
  (counted === 'visits' ? groups.find((group) => !group.inOrder) : undefined)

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

    const errorsSince = (from: number, standsNow: (problem: number) => StandsNow) => {
      const came = sql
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
        .map((row) => ({
          stands: standsNow(Column.number(row, 'problem')),
          began: Column.number(row, 'began'),
          count: Column.number(row, 'count'),
        }))
      const those = (one: StandsNow) =>
        byHour(
          from,
          came.filter(({ stands }) => stands === one),
        )
      return { errors: those('open'), mended: those('mended') }
    }

    /** The running day and those before it that were seen whole, the first one first. */
    const wholeDays = (now: number): readonly Day[] => {
      const today = Day.of(new Date(now))
      const before = Array.from({ length: DAYS - 1 }, (_, nth) => today - DAYS + 1 + nth)
      return [...before.filter((day) => users.isWhole({ day }, now)), today]
    }

    const ofGroup = ({ name, called, total }: CalledGroup, now: number): Vital => {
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
      const on = (day: Day): number => counts.get(day) ?? 0
      /** What came on a day in the hours that the beat has of it. */
      const laterOn = (day: Day): number =>
        sumOf(
          sql
            .run(
              `SELECT day_before.count - coalesce(earlier.count, 0) AS count FROM
                (SELECT category, action, type, person + pipeline + agent AS count FROM events
                  WHERE day = ?2 AND ${isAmong}) AS day_before
              JOIN (SELECT category, action, type, min(hour), person + pipeline + agent AS count
                FROM earlier WHERE day = ?2 AND hour >= ?3 GROUP BY category, action, type) AS earlier
              USING (category, action, type)`,
              those,
              day,
              (Math.floor(now / HOUR) % HOURS) + 1,
            )
            .map((row) => Column.number(row, 'count')),
        )
      const [yesterday, later] = [today - 1, laterOn(today - 1)]
      const isSeen = days.includes(today - 2)
      return {
        counts: { group: name, called },
        each: days.map(on),
        lately: {
          now: on(today) + later,
          before: isSeen ? on(yesterday) - later + laterOn(today - 2) : null,
          isWorkedOut: false,
        },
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
        lately: null,
      }
    }

    const { during } = Runs.in(sql)

    /** Visitors came as their visits did, over the hours of a day. */
    const cameOn = (day: Day, { from, to }: Span): number => {
      const [begins, ends] = [Day.begins(day), Day.begins(day + 1)]
      const some = during('browser', {
        from: Math.max(from, begins),
        to: Math.min(to, ends),
      }).person
      if (counted === 'visits' || some === 0) return some
      const all = during('browser', { from: begins, to: ends }).person
      return (Number(soFar({ day })) * some) / all
    }

    /** What came in 24 hours, which lie in two days unless they are those of one. */
    const cameIn = (from: number): number => {
      const span = { from, to: from + HOURS * HOUR }
      const day = Day.of(new Date(from))
      return Math.round(cameOn(day, span) + cameOn(day + 1, span))
    }

    const ofDays = (now: number): Vital => {
      const [from, before] = [beganAt(now), beganAt(now) - HOURS * HOUR]
      const isSeen = users.isWhole({ day: Day.of(new Date(before)) }, now)
      return {
        counts: counted,
        each: wholeDays(now).map((day) => soFar({ day })),
        lately: {
          now: cameIn(from),
          before: isSeen ? cameIn(before) : null,
          isWorkedOut: counted === 'visitors',
        },
      }
    }

    const chosen = (): CalledGroup | undefined => {
      const called = names.all()
      if (counted === 'repositories' || called.groups.length === 0) return undefined
      return chosenOf(counted, Called.by(called).groups(ProjectEvent.all(events)))
    }

    const vital = (now: number): Vital => {
      if (counted === 'repositories') return ofRepositories(now)
      const group = chosen()
      return group === undefined ? ofDays(now) : ofGroup(group, now)
    }

    return {
      counts: (): Vital['counts'] => {
        const group = chosen()
        return group === undefined ? counted : { group: group.name, called: group.called }
      },

      of: (now: number, standsNow: (problem: number) => StandsNow): Pulse => {
        const from = beganAt(now)
        return {
          vital: vital(now),
          from,
          ran: ranSince(from),
          ...errorsSince(from, standsNow),
        }
      },
    }
  },
} as const
