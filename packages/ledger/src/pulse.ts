import { ByEvent, Day, onceFor, ProjectEvent, type Period } from '@reflex/counting'
import { Called, type CalledGroup, type EventNames, type Vocabulary } from '@reflex/messages'
import { BadLately, type BadFelt } from './bad-lately.ts'
import { EventsLately } from './events-lately.ts'
import { FormerWords } from './former-words.ts'
import { KnownEvents } from './known-events.ts'
import type { NamesOfEvents } from './names-of-events.ts'
import { Runs, type Span } from './runs.ts'
import { Column, type Sql } from './sql.ts'
import { ToldSince } from './told-since.ts'
import type { Users } from './users.ts'
import type { Whys } from './whys.ts'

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
  /** What more of it is, where its makers say so of all that it counts. */
  readonly more?: 'good' | 'bad' | null
  /** On how many of those days it came at about the time at which it came last, where it came once in 24 hours at most. */
  readonly onTime?: number
}

/** How a project lives: how much of it there is, and what went wrong by the hour. */
export type Pulse = {
  readonly vital: Vital
  /** When the first hour of the beat began. */
  readonly from: number
  readonly ran: readonly number[]
  /**
   * How much of what the makers count came in each of them, which together is the vital of 24 hours. It
   * is null of who came, for those are told apart by the day.
   */
  readonly did: readonly number[] | null
  /** The errors of problems that are open: nobody has repaired those yet. */
  readonly errors: readonly number[]
  /** The errors of problems that have their repair by now. */
  readonly mended: readonly number[]
  /** What came most of all that its makers call bad, or null when nothing of it came. */
  readonly bad: BadLately | null
  /** What of it hits enough to need a decision, the most harm first. */
  readonly felt: readonly BadFelt[]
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

type Group = CalledGroup | undefined

/** What the makers call its events, and the group that is counted, or none where that is who came. */
type Chosen = { readonly its: EventNames; readonly group: Group }

/** What its makers chose to be counted: who came, or the first group that says so. */
const chosenOf = (
  { users, events }: Vocabulary,
  its: EventNames,
  found: ByEvent<ProjectEvent>,
): Group => {
  const called = Called.by(its)
  const said = called.firstGroup((group) => group.called !== undefined, found)
  if (said !== undefined || users !== 'visits') return said
  return (
    // A sum of steps counts whoever went on once for each.
    called.firstGroup((group) => group.inOrder !== true, found) ??
    called.groups(ProjectEvent.all(events)).find((group) => !group.inOrder)
  )
}

export const Pulse = {
  in: (
    sql: Sql,
    vocabulary: Vocabulary,
    users: ReturnType<typeof Users.in>,
    names: ReturnType<typeof NamesOfEvents.in>,
    askedOf: ReturnType<typeof Whys.in>['ofEvent'],
  ) => {
    const counted = vocabulary.users
    const found = ByEvent.in(vocabulary.events)
    const [eventsLately, badLately] = [EventsLately.in(sql), BadLately.in(sql, found, askedOf)]
    const [known, former] = [KnownEvents.in(sql), FormerWords.in(sql)]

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

    const ofGroup = ({ name, called, total }: CalledGroup, its: EventNames, now: number): Vital => {
      const calledBy = Called.by(its)
      const today = Day.of(new Date(now))
      const counts = eventsLately.since(today - DAYS + 1, total)
      const none = total.map(() => 0)
      const on = (day: Day): readonly number[] => counts.get(day) ?? none
      const laterOn = (day: Day) => eventsLately.laterOn(day, now, total)
      const [later, laterBefore] = [laterOn(today - 1), laterOn(today - 2)]
      const cameNow = on(today).map((count, nth) => count + Number(later[nth]))
      const told = ToldSince.of(total, known.since(total), counts, former.eventsGone())

      const days = wholeDays(now)
      const inTurn = days.filter(
        (day) => day === today || told.isNearlyAll(cameNow, Day.begins(day), on(day)),
      )
      const before = beganAt(now) - HOURS * HOUR
      const earlier = on(today - 2).map((count, nth) => count - Number(laterBefore[nth]))
      const isSeen = days.includes(today - 2) && told.isNearlyAll(cameNow, before, earlier)
      const lately = sumOf(cameNow)
      return {
        counts: { group: name, called },
        more: Called.moreOfAll(total.map((one) => calledBy.event(one).more)),
        each: inTurn.map((day) => sumOf(on(day))),
        ...(lately <= 1 && { onTime: eventsLately.onTime(today - DAYS + 1, total) }),
        lately: {
          now: lately,
          before: isSeen ? sumOf(on(today - 1)) - sumOf(later) + sumOf(laterBefore) : null,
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

    /** Each page asks for this more than once. */
    const groupIn = onceFor((its: EventNames): Group =>
      counted === 'repositories' || its.groups.length === 0
        ? undefined
        : chosenOf(vocabulary, its, found),
    )
    const chosen = (): Chosen => {
      const its = names.all()
      return { its, group: groupIn(its) }
    }

    const vital = (now: number, { its, group }: Chosen): Vital => {
      if (counted === 'repositories') return ofRepositories(now)
      return group === undefined ? ofDays(now) : ofGroup(group, its, now)
    }

    /** What it is there for, and what its makers call bad beside that. */
    const badOf = (now: number, those: Chosen): Pick<Pulse, 'vital' | 'bad' | 'felt'> => {
      const thereFor = vital(now, those)
      const { lately } = thereFor
      const counts = { events: those.group?.total ?? [], count: lately && lately.now }
      return { vital: thereFor, ...badLately.of(now, those.its, counts) }
    }

    return {
      counts: (): Vital['counts'] => {
        const { group } = chosen()
        return group === undefined ? counted : { group: group.name, called: group.called }
      },

      bad: (now: number) => badOf(now, chosen()),

      of: (now: number, standsNow: (problem: number) => StandsNow): Pulse => {
        const [from, those] = [beganAt(now), chosen()]
        const { group } = those
        return {
          ...badOf(now, those),
          from,
          ran: ranSince(from),
          did: group === undefined ? null : eventsLately.inHours(from, group.total),
          ...errorsSince(from, standsNow),
        }
      },
    }
  },
} as const
