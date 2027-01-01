import { Course, type Lately } from './course.ts'

/** So many days are held against as many just before them. */
export type SpanOfDays = 1 | 7 | 30

/** How often something happened in a span and in the one before it, both until the same hour. */
export type Compared = {
  readonly now: number
  readonly was: number
  /** Whether it began within these two, and so has nothing to be held against. */
  readonly isNew: boolean
  /** How far it went from each whole span to the next, the newest first. */
  readonly steps: readonly number[]
  /** How often each who did it did so, at least, or nothing where nobody knows that. */
  readonly each?: number
}

/** So often it has to have happened in both together. */
const FEWEST = 10

const MOST_STEPS = 8

const DAY_OF_HOURS = 24

/** With fewer steps than these nobody knows well how far something swings. */
const ENOUGH_STEPS = 5
const SWING_OF_A_STRANGER = 0.5

/** Of the changes that are named, about so many may be chance. */
const BY_CHANCE = 0.05

/** From the middle one of some distances to what is their spread, when chance alone makes them. */
const SPREAD_OF_MIDDLE = 1.48

const sum = (counts: readonly number[]): number => counts.reduce((all, one) => all + one, 0)

/** How far one number is from another, as a proportion, and the same both ways. */
const distance = (one: number, other: number): number =>
  Math.abs(Math.log((one + 0.5) / (other + 0.5)))

const middle = (distances: readonly number[]): number =>
  distances.toSorted((one, other) => one - other)[Math.floor(distances.length / 2)] ?? 0

const swings = (
  { now: came, was: cameBefore, steps, each = 1 }: Compared,
  ofOthers = SWING_OF_A_STRANGER,
): number => {
  // What one does ninety times happened to one, and chance goes by those.
  const [now, was] = [came / each, cameBefore / each]
  const usual = SPREAD_OF_MIDDLE * middle(steps)
  const known = steps.length < ENOUGH_STEPS ? Math.max(usual, ofOthers) : usual
  const ofChance = Math.sqrt(1 / (now + 0.5) + 1 / (was + 0.5))
  return distance(now, was) / Math.max(known, ofChance)
}

/** What was compared of so many together says how far things in a project swing, and never less than this. */
const ENOUGH_OTHERS = 5
const LEAST_OF_OTHERS = 0.25

/** How far a thing swings of which nobody knows that yet: as the others did from the one time to the other. */
const swingOfOthers = (all: readonly Compared[]): number => {
  const steps = all
    .filter(({ now, was, isNew }) => now + was >= FEWEST && !isNew)
    .map(({ now, was }) => distance(now, was))
  return steps.length < ENOUGH_OTHERS
    ? SWING_OF_A_STRANGER
    : Math.max(LEAST_OF_OTHERS, SPREAD_OF_MIDDLE * middle(steps))
}

/** How likely chance alone goes so many swings or more: Abramowitz and Stegun, 26.2.17. */
const chanceOf = (many: number): number => {
  const t = 1 / (1 + 0.2316419 * many)
  const series = [0.31938153, -0.356563782, 1.781477937, -1.821255978, 1.330274429]
  const inside = series.reduceRight((all, one) => (all + one) * t, 0)
  return 2 * (Math.exp(-(many ** 2) / 2) / Math.sqrt(2 * Math.PI)) * inside
}

/** How often something came in some days, of which the running one is less than one. */
type Stretch = { readonly count: number; readonly days: number }

const rateOf = ({ count, days }: Stretch): number => count / days

/** How much likelier these counts are when each stretch has a rate of its own than with one for both. */
const setsApart = (before: Stretch, after: Stretch): number => {
  const both = (before.count + after.count) / (before.days + after.days)
  return [before, after].reduce(
    (all, one) => all + (one.count === 0 ? 0 : one.count * Math.log(rateOf(one) / both)),
    0,
  )
}

/** How much of a day had come by this hour, on the days that today is held against. */
const shareOfToday = ({ days, untilHour }: Lately): number => {
  const until = untilHour[1] + untilHour[7] + untilHour[30]
  const whole = sum([1, 7, 30].flatMap((ago) => days.slice(-1 - ago, -ago)))
  return (until + 0.5) / (whole + 1)
}

/** How far it went from each whole span to the next, of which the newest ended so many days ago. */
const stepsUntil = (days: readonly number[], span: SpanOfDays, ago: number): readonly number[] => {
  const began = days.findIndex((count) => count > 0)
  const ends = Array.from(
    { length: MOST_STEPS + 1 },
    (_, nth) => days.length - 1 - ago - span * nth,
  )
  const whole = ends
    .filter((last) => last - span + 1 >= began)
    .map((last) => sum(days.slice(last - span + 1, last + 1)))
  return whole.flatMap((one, nth) =>
    whole.slice(nth + 1, nth + 2).map((before) => distance(one, before)),
  )
}

/** The last 24 hours reach into yesterday, so the day before that is the newest that has none of them. */
const BEFORE_THE_HOURS = 2

/** So many hours until the running one, and the same hours of the day before. */
const hoursOf = (
  { hours }: Lately,
  many: number,
): readonly [now: readonly number[], was: readonly number[]] => {
  const [from, to] = [Course.hours + 1 - many, Course.hours + 1]
  return [hours.slice(from, to), hours.slice(from - DAY_OF_HOURS, to - DAY_OF_HOURS)]
}

/** The same in pairs. */
const byHour = (course: Lately, many: number): readonly (readonly [now: number, was: number])[] => {
  const [now, was] = hoursOf(course, many)
  return now.map((count, nth) => [count, Number(was[nth])])
}

/** Which events happen more or less often than before: docs/specs/006-counting/changes.md. */
export const Change = {
  /** Nine in ten of a sum have to have been told in both times, for no more of it than this may be new (default). */
  mayBeToldLate: 1 / 10,

  /** Holds the last hours, 24 at most and the running one among them, against the same ones of the day before. */
  ofHours: (course: Lately, many: number): Omit<Compared, 'isNew'> => {
    const [now, was] = hoursOf(course, many)
    return {
      now: sum(now),
      was: sum(was),
      get steps() {
        return stepsUntil(course.days, 1, BEFORE_THE_HOURS)
      },
    }
  },

  /**
   * How many of these hours it has come more often, or less: those until now that go furthest from
   * the same ones of the day before. So the rhythm of a day is no change.
   */
  beganHoursAgo: (course: Lately, many: number): number => {
    const { now, was } = Change.ofHours(course, many)
    // The running hour is less than one yet, so by itself it would look like a fall.
    const each = byHour(course, many).slice(0, -1)
    const [furthest] = each
      .map((_, nth) => {
        const until = each.slice(nth)
        const [came, before] = [
          sum(until.map(([its]) => its)) + 0.5,
          sum(until.map(([, its]) => its)) + 0.5,
        ]
        return { hoursAgo: many - nth, came, before }
      })
      .filter(({ came, before }) => (came - before) * (now - was) > 0)
      .map((one) => ({
        ...one,
        far: one.came * Math.log(one.came / one.before) - one.came + one.before,
      }))
      .toSorted((one, other) => other.far - one.far)
    return furthest?.hoursAgo ?? many
  },

  /** Holds the last days of a course against as many before them. */
  of: ({ days, untilHour }: Lately, span: SpanOfDays): Compared => {
    const today = Course.days - 1
    /** The whole span that ends on this day. */
    const until = (last: number): readonly number[] => days.slice(last - span + 1, last + 1)

    const began = days.findIndex((count) => count > 0)
    const was = sum(until(today - span).slice(0, -1)) + untilHour[span]
    // Before 30 days and the 30 before those nothing is known, so there it only has to be absent.
    const isKnownBefore = today - 3 * span + 1 >= 0

    return {
      now: sum(until(today).slice(0, -1)) + untilHour[0],
      was,
      isNew: isKnownBefore ? began > today - 2 * span : was === 0,
      get steps() {
        return stepsUntil(days, span, span)
      },
    }
  },

  /** Whether so many in both times together are enough for a change. */
  isEnough: (count: number): boolean => count >= FEWEST,

  /** How many times its usual swing it went, or that of others while it has none of its own. */
  swings,

  swingOfOthers,

  /** How many days ago it began to come more often, or less: 0 is today. */
  beganDaysAgo: (course: Lately, span: SpanOfDays): number => {
    const { now, was } = Change.of(course, span)
    const whole = course.days.slice(-2 * span, -1)
    const today = { count: course.untilHour[0], days: shareOfToday(course) }

    const [first] = whole
      .map((_, nth) => {
        const [before, after] = [whole.slice(0, nth + 1), whole.slice(nth + 1)]
        return {
          daysAgo: after.length,
          before: { count: sum(before), days: before.length },
          after: { count: sum(after) + today.count, days: after.length + today.days },
        }
      })
      .filter(({ before, after }) => (rateOf(after) - rateOf(before)) * (now - was) > 0)
      .toSorted(
        (one, other) => setsApart(other.before, other.after) - setsApart(one.before, one.after),
      )
    return first?.daysAgo ?? span - 1
  },

  /** Those of all that changed beyond their usual swing, the furthest first. What only began did not. */
  among: <One>(all: readonly One[], comparedOf: (one: One) => Compared): readonly One[] => {
    const those = all.map((one) => ({ one, compared: comparedOf(one) }))
    const ofOthers = swingOfOthers(those.map(({ compared }) => compared))
    const byFar = those
      .filter(({ compared: { now, was, isNew } }) => now + was >= FEWEST && !isNew)
      .map(({ one, compared }) => ({ one, far: swings(compared, ofOthers) }))
      .toSorted((one, other) => other.far - one.far)
    // Benjamini and Hochberg: the last one that is unlikely enough for its place takes along all before it.
    const last = byFar.findLastIndex(
      ({ far }, nth) => chanceOf(far) <= (BY_CHANCE * (nth + 1)) / byFar.length,
    )

    return byFar.slice(0, last + 1).map(({ one }) => one)
  },
} as const
