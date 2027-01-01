import { Change, Course, Day, onceFor, type Compared, type SpanOfDays } from '@reflex/counting'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Times } from './times.ts'

const HOUR = 3_600_000
const DAY_OF_HOURS = 24

/** How many days a page can be about: a year goes by the week, and is held against nothing. */
export type DaysOfPage = SpanOfDays | 365

const YEAR = 365

/** The columns of a page about days go back so far, or as far as there are any. */
const LINE = 30

/** With fewer hours than these beside those of the day before nobody knows whether a day is another one. */
const FEWEST_HOURS = 6

/** For so many days nearly everything that comes is there for the first time. */
const NEARLY_ALL_NEW = 7

/** Until then everything in a project began within the two days that are compared. */
const YOUNG = 72

const SAYS: Readonly<Record<DaysOfPage, readonly [within: string, before: string, whole: string]>> =
  {
    1: ['in 24 hours', 'the day before', 'In the last 24 hours, beside the 24 before'],
    7: ['in 7 days', 'the 7 days before', 'In the last 7 days, beside the 7 before'],
    30: ['in 30 days', 'the 30 days before', 'In the last 30 days, beside the 30 before'],
    365: ['in a year', 'the year before', 'In the last year, by the week'],
  }

/** So many days are held against as many before them, for whatever is told of a year. */
const heldFor = (days: DaysOfPage): SpanOfDays => (days === YEAR ? LINE : days)

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

const none = (many: number): readonly number[] => Array.from({ length: many }, () => 0)

const hourOf = (moment: number): number => Math.floor(moment / HOUR)

/** What it is the sum of, for each of those may be told since another moment. */
const partsOf = (course: Course): readonly Course[] => {
  // Most of what a page tells is one thing, which never had other kinds.
  if (course.of === undefined && course.kindOf === undefined) return [course]
  return [...Map.groupBy(new Set(course.of ?? [course]), ({ kindOf }) => kindOf)].flatMap(
    // All kinds of something are what it was before it had any.
    ([kindOf, its]) => (its.length === kindOf?.many ? [kindOf.all] : its),
  )
}

/** The same, where somebody knows whether it is new. Its steps are still worked out only where somebody asks. */
const knownAs = (its: Omit<Compared, 'isNew'>, isNew: boolean): Compared => ({
  now: its.now,
  was: its.was,
  isNew,
  get steps() {
    return its.steps
  },
})

/**
 * The time that a page is about: how much of it is known, what it is held against, and what its
 * columns stand for. A day goes by the hour, and a year by the week.
 */
export const Stretch = {
  of: (
    /** The first hour of anything that was counted, or null of nothing. */
    began: number | null,
    span: DaysOfPage,
    clock: Clock,
    /** From when on it is known at which hour everything came, or null when it always was. */
    hoursKeptSince: number | null = null,
  ) => {
    const { now } = clock
    const [today, running] = [Day.of(new Date(now)), hourOf(now)]
    const first = began ?? now
    const firstDay = Day.of(new Date(first))

    const firstHour = Math.max(hourOf(first), hourOf(hoursKeptSince ?? first))
    const age = running - firstHour
    /** So many hours, the running one among them, have the same ones of the day before beside them. */
    const beside = Math.max(0, Math.min(DAY_OF_HOURS, age - DAY_OF_HOURS))

    /** What was counted from its first hour on is held against nothing before both were seen whole. */
    const isEarly = (days: DaysOfPage): boolean => {
      if (days === YEAR) return true
      return days === 1 ? beside < FEWEST_HOURS : firstDay > today - 2 * days
    }

    /**
     * The hour from which on it could be told, which is that of its first message at the latest.
     * Null of what came before the hours that are kept, or never.
     */
    const ownFrom = ({ days, hours, knownSince }: Course): number | null => {
      const nth = hours.findIndex((count) => count > 0)
      // What the days have and the hours do not came before those.
      const isOlder = sumOf(days) > sumOf(hours)
      if (isOlder) return null
      const from = [
        ...(nth < 0 ? [] : [running - (hours.length - 1 - nth)]),
        ...(knownSince ? [hourOf(knownSince)] : []),
      ]
      return from.length === 0 ? null : Math.min(...from)
    }

    /** The same of a kind, which is another one since its kinds are. */
    const toldFrom = (course: Course): number | null => {
      const { kindOf } = course
      const own = ownFrom(course)
      return kindOf === undefined ? own : Math.max(own ?? 0, hourOf(kindOf.since))
    }

    /** The first of them with which those before it are more of the whole than may be told late. */
    const firstToMatter = (parts: readonly Course[], days: DaysOfPage): Course | undefined => {
      if (parts.length === 1) return parts[0]
      const counts = parts.map((one) => alone(one, days))
      const upTo = (nth: number) => sumOf(counts.slice(0, nth + 1))
      return parts.find((_, nth) => upTo(nth) > Change.mayBeToldLate * upTo(parts.length))
    }

    /** How many hours have the same ones of the day before beside them in which it was told already. */
    const besideOne = onceFor((one: Course): number => {
      const from = toldFrom(one)
      // The hour of its first message counts as a whole one.
      return from === null
        ? beside
        : Math.max(0, Math.min(beside, running - from + 1 - DAY_OF_HOURS))
    })

    /**
     * The same of nearly all of a sum. What a version began to tell this night did not come "none"
     * yesterday: nobody knows.
     */
    const besideOf = (parts: readonly Course[]): number => {
      const latestFirst = parts.toSorted((one, other) => besideOne(one) - besideOne(other))
      const one = firstToMatter(latestFirst, 1)
      return one === undefined ? beside : besideOne(one)
    }

    const compared = (course: Course, days: DaysOfPage): Compared => {
      const parts = partsOf(course)
      if (days === 1) {
        const many = besideOf(parts)
        const its = Change.ofHours(course, many)
        return knownAs(its, many < FEWEST_HOURS || (age < YOUNG && its.was === 0))
      }
      const isWithin = (moment: number): boolean =>
        Day.of(new Date(moment)) > today - 2 * heldFor(days)
      const isNewOf = (one: Course): boolean =>
        (one.kindOf !== undefined && isWithin(one.kindOf.since)) ||
        (Change.of(one, heldFor(days)).isNew && (!one.knownSince || isWithin(one.knownSince)))
      const newFirst = parts.toSorted((one, other) => Number(isNewOf(other)) - Number(isNewOf(one)))
      const one = firstToMatter(newFirst, days)
      return knownAs(Change.of(course, heldFor(days)), one !== undefined && isNewOf(one))
    }

    /**
     * At least as often as it came in both of the times that are compared. This is sooner known than
     * what each of them brought, and most of what comes is too little for a change.
     */
    const atMostInBoth = ({ days, hours }: Course): number =>
      sumOf(span === 1 ? hours : days.slice(-2 * heldFor(span)))

    /**
     * How often each of these came before, which are all told by one thing, or null while not all of
     * that time is known. So one that never came until now is known not to have come.
     */
    const eachBefore = (courses: readonly Course[], days: DaysOfPage): readonly number[] | null => {
      const whole = Course.sum(courses)
      if (isEarly(days) || compared(whole, days).isNew) return null
      if (days !== 1) return courses.map((one) => Change.of(one, heldFor(days)).was)
      return besideOf([whole]) < DAY_OF_HOURS
        ? null
        : courses.map((one) => Change.ofHours(one, DAY_OF_HOURS).was)
    }

    /** So many hours of the last day are known, the running one among them. */
    const columns = Math.min(DAY_OF_HOURS, running - firstHour + 1)

    const alone = (course: Course, days: DaysOfPage) => {
      const counts = () => {
        if (days === YEAR) return course.year
        return days === 1 ? course.hours.slice(-columns) : course.days.slice(-days)
      }
      return sumOf(counts())
    }

    const isByHour = span === 1
    const isAlone = isEarly(span)
    const weeks = Math.min(Course.weeks, Math.ceil((today - firstDay + 1) / 7))
    const line = Math.min(LINE, today - firstDay + 1)

    const each = ({ hours, days, year }: Course) => {
      if (span === YEAR) return year.slice(-weeks)
      if (!isByHour) return days.slice(-line)
      if (hours.length === 0) return none(columns)
      return hours.slice(-columns)
    }

    /** When the column of so long ago began. */
    const begins = (ago: number): number =>
      isByHour ? (running - ago) * HOUR : Day.begins(today - ago)

    const timeOf = (moment: number): string => {
      const time = clock.time(moment)
      return clock.moment(moment) === time ? time : `yesterday, ${time}`
    }

    const [within, before, inWhole] = SAYS[span]
    const saysWithin = (): string => {
      if (isByHour && isAlone && columns < DAY_OF_HOURS) {
        if (firstHour > hourOf(first)) return `in the last ${columns} hours`
        return columns === 1 ? 'in the first hour' : `in the first ${columns} hours`
      }
      if (isByHour || today - firstDay + 1 >= span) return within
      return firstDay === today ? 'today' : `since ${Times.name({ day: firstDay }, now)}`
    }

    const until = clock.time(running * HOUR)
    const saysEnds = (): readonly [from: string, to: string] => {
      if (isByHour) return [timeOf(begins(columns - 1)), 'now']
      if (span !== YEAR) return [`${Count.of(line - 1, 'day')} ago`, 'today, until now']
      return [`${Count.of(weeks - 1, 'week')} ago`, 'this week']
    }
    const saysUntil = (): string => {
      if (isByHour) return 'Counted until now.'
      return isEarly(1)
        ? 'Days are in UTC.'
        : `Days are in UTC. Today is counted until ${until}, and so is the day that it stands beside.`
    }

    return {
      span,
      isByHour,
      isEarly,

      /** Whether it began so lately that nearly everything in it is new. */
      isYoung: today - firstDay < NEARLY_ALL_NEW,

      /** As in `on 27 December`. */
      began: firstDay === today ? 'today' : `on ${Times.name({ day: firstDay }, now)}`,
      compared,
      atMostInBoth,
      eachBefore,
      alone,

      /**
       * Since when the hours of the day before are known, while that is not all of them, as in
       * `since 01:00`. The number is of 24 hours all the same, and what it is held against of those alone.
       */
      partly: (course: Course): string | null => {
        const many = besideOf(partsOf(course))
        return isByHour && many >= FEWEST_HOURS && many < DAY_OF_HOURS
          ? `since ${timeOf(begins(many - 1))}`
          : null
      },

      /** Whether some of it is told by other kinds since, so that none of those says nothing of it. */
      isToldAnew: (course: Course): boolean =>
        partsOf(course).some(({ kindOf }) => kindOf !== undefined),

      /** Why the time before is not known of what is told too late for that, or null of a sum. */
      whyUnknown: (course: Course): string | null => {
        const [only, ...others] = partsOf(course)
        const from = only === undefined || others.length > 0 ? null : toldFrom(only)
        if (only === undefined || from === null) return null
        const is = ownFrom(only) === from ? 'It is told' : 'It is told by other kinds'
        return `${is} since ${timeOf(from * HOUR)}, so the day before is not known.`
      },

      /** How often it came in each column, of which the last one is now. */
      each,

      /** The same of the day before, or null where nothing stands beside it. */
      before: ({ hours }: Pick<Course, 'hours'>): readonly number[] | null => {
        if (!isByHour || isAlone || beside < DAY_OF_HOURS) return null
        return hours.length === 0
          ? none(columns)
          : hours.slice(-DAY_OF_HOURS - columns, -DAY_OF_HOURS)
      },

      /** Which column it fell into, counted back from the last one. */
      agoOf: (moment: number): number =>
        isByHour ? running - hourOf(moment) : today - Day.of(new Date(moment)),

      begins,

      /** In how many columns before the last one it began to come more often, or less. */
      beganAgo: (course: Course): number => {
        if (isByHour) return Change.beganHoursAgo(course, besideOf(partsOf(course))) - 1
        return Change.beganDaysAgo(course, heldFor(span))
      },

      /** As in `at 14:00`, `yesterday at 14:00`, `today` and `on 23 November`. */
      at: (ago: number): string => {
        if (isByHour)
          return timeOf(begins(ago))
            .replace(/^(yesterday), |^/, '$1 at ')
            .trim()
        return ago === 0 ? 'today' : `on ${Times.name({ day: today - ago }, now)}`
      },

      /** As in `since 14:00` and `since 23 November`. */
      since: (ago: number): string => {
        if (isByHour) return `since ${timeOf(begins(ago))}`
        return `since ${ago === 0 ? 'today' : Times.name({ day: today - ago }, now)}`
      },

      /** As in `from 14:00 to 15:00`, `yesterday from 14:00 to 15:00` and `since 14:00`, of the column of an hour. */
      during: (ago: number): string =>
        ago === 0
          ? `since ${timeOf(begins(ago))}`
          : `${timeOf(begins(ago))
              .replace(/^(yesterday), |^/, '$1 from ')
              .trim()} to ${clock.time(begins(ago - 1))}`,

      /** As in `in 24 hours`, or since when, for a project that is younger. */
      within: saysWithin(),

      /** What so many days are called of a project that is younger, as in `Since 28 December`, or null of an older one. */
      nameOf: (days: DaysOfPage): string | null =>
        days === 1 || firstDay === today || today - firstDay + 1 >= days
          ? null
          : `Since ${Times.name({ day: firstDay }, now)}`,

      /** What its first column is called, and its last one. */
      ends: saysEnds(),

      /** What it is held against, as in `the day before`. */
      than: before,

      /** As in `In the last 7 days, beside the 7 before.` */
      inWhole: `${inWhole}.`,

      until: saysUntil(),

      /** When it can be held against the time before it, as in `from 30 December, 07:00 on`. */
      canBeCompared:
        span === 1
          ? `from ${clock.hour((firstHour + DAY_OF_HOURS + FEWEST_HOURS) * HOUR)} on`
          : `from ${Times.name({ day: firstDay + 2 * span }, now)} on`,
    }
  },

  /** What a page is about at first: 7 days once these can be compared, and the last day until then. */
  atFirst: (began: number | null, clock: Clock): DaysOfPage =>
    Stretch.of(began, 7, clock).isEarly(7) ? 1 : 7,
} as const

export type Stretch = ReturnType<typeof Stretch.of>
