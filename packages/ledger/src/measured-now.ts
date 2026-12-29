import { Standing, type Budget, type State } from '@reflex/measuring'
import { History, type Happening } from './history.ts'
import { MeasuredCounts } from './measured-counts.ts'
import { MeasuredProblems } from './measured-problems.ts'
import type { MeasuredTasks } from './measured-tasks.ts'
import {
  Measurements,
  type InRoundKept,
  type MeasurementKept,
  type RoundSeen,
} from './measurements.ts'
import type { ProblemInNews } from './news.ts'
import { Column, onlyRow, type Sql } from './sql.ts'
import type { WhyOfMeasurement } from './whys.ts'
import { hasAll } from './words.ts'

/** A measurement as it stands now, with its last rounds that count, the first one first. */
export type MeasurementNow = MeasurementKept & {
  readonly state: State
  readonly lately: readonly InRoundKept[]
  /** The last of those, or null while none counts. */
  readonly latest: InRoundKept | null
  /** The last that somebody asked of it, or null. */
  readonly asked: WhyOfMeasurement | null
  /** Its budget, where somebody has to say what becomes of that, or null. */
  readonly asks: Budget | null
}

/** One of which a round counts, and which somebody measured lately. */
export type MeasurementListed = MeasurementNow & { readonly latest: InRoundKept }

export type MeasurementsFound = {
  readonly all: number
  readonly first: readonly MeasurementNow[]
}

/** All that is measured of a project. */
export type AllMeasured = {
  /** The rounds that count, or null before the first. */
  readonly rounds: {
    readonly many: number
    readonly since: number
    /** The one that was measured last, and how many of these measurements it had. */
    readonly last: RoundSeen
    readonly inLast: number
  } | null
  readonly measurements: readonly MeasurementListed[]
  readonly counts: MeasuredCounts
  /** Each group that is over its budget. */
  readonly problems: readonly ProblemInNews[]
}

/** All that is known of one measurement. */
export type OneMeasured = {
  readonly measurement: MeasurementNow
  /** How many rounds it has, also those that count for nothing. */
  readonly rounds: number
  /** Its last rounds that count for nothing, the first one first. */
  readonly apart: readonly InRoundKept[]
  /** The other measurements of its group. */
  readonly beside: readonly MeasurementListed[]
  /** The problem that it is part of, or null without one. */
  readonly problem: ProblemInNews | null
  /** What was done to what somebody asked of it. */
  readonly history: readonly Happening[]
}

/** One of which somebody has to say what becomes of its budget. */
export type MeasurementAsking = MeasurementListed & {
  readonly standing: { readonly budget: Budget; readonly wouldHold: Budget }
}

export type MeasurementsAsking = {
  readonly all: number
  readonly first: readonly MeasurementAsking[]
}

/** So many rounds are drawn of each. */
const DRAWN = 32

const isAsking = (one: MeasurementListed): one is MeasurementAsking => one.asks !== null

const isCounted = (one: MeasurementNow): one is MeasurementListed => one.latest !== null

/** What is measured, as it stands whenever somebody looks: docs/specs/015-measurements/measurements.md, "On the pages". */
export const MeasuredNow = {
  in: (
    sql: Sql,
    tasks: ReturnType<typeof MeasuredTasks.in>,
    problemOf: (number: number, now: number) => ProblemInNews,
  ) => {
    const [measurements, problems] = [Measurements.in(sql), MeasuredProblems.in(sql)]

    const nowOf = (one: MeasurementKept, now: number, most: number): MeasurementNow => {
      const lately = measurements.rounds(one.number, most)
      const state = Standing.state(one.standing, now)
      return {
        ...one,
        state,
        lately,
        latest: lately.at(-1) ?? null,
        asked: tasks.at(one.path),
        asks: tasks.asks(one, now),
      }
    }

    const listed = (
      all: readonly MeasurementKept[],
      now: number,
      most: number,
    ): readonly MeasurementListed[] =>
      all
        .filter((one) => MeasuredCounts.isLately(one, now))
        .map((one) => nowOf(one, now, most))
        .filter(isCounted)

    const roundsOf = (all: readonly MeasurementListed[]): AllMeasured['rounds'] => {
      const last = measurements.lastRound()
      if (last === null) return null

      const counted = onlyRow(
        sql.run(`SELECT count(*) AS many, min(at) AS since FROM rounds WHERE pushed = 1`),
      )
      const inLast = new Set(measurements.inRound(last.round))
      return {
        many: Column.number(counted, 'many'),
        since: Column.number(counted, 'since'),
        last,
        inLast: all.filter(({ number }) => inLast.has(number)).length,
      }
    }

    return {
      all: (now: number): AllMeasured => {
        const there = listed(measurements.all(), now, DRAWN)
        const over = new Set(
          there.filter(({ state }) => state === 'over').map(({ group }) => group),
        )
        return {
          rounds: roundsOf(there),
          measurements: there,
          counts: MeasuredCounts.of(there),
          problems: [...over].flatMap((group) => {
            const number = problems.numberOf(group)
            return number === null ? [] : [problemOf(number, now)]
          }),
        }
      },

      asking: (now: number, most: number): MeasurementsAsking => {
        const all = measurements.all().filter((one) => tasks.asks(one, now) !== null)
        return { all: all.length, first: listed(all.slice(0, most), now, DRAWN).filter(isAsking) }
      },

      /** Those that have all of these words in their group and name, also when nobody measures them any more. */
      find: (words: readonly string[], now: number, most: number): MeasurementsFound => {
        const found =
          words.length === 0
            ? []
            : measurements.all().filter(({ group, name }) => hasAll(`${group} ${name}`, words))
        return {
          all: found.length,
          first: found.slice(0, most).map((one) => nowOf(one, now, 1)),
        }
      },

      /** The one at this address, or null when there is none. */
      one: (path: string, now: number): OneMeasured | null => {
        const measurement = measurements.at(path)
        if (measurement === null) return null

        const { number, group } = measurement
        const problem = problems.numberOf(group)
        const isPart = problems.of(group).over.some((one) => one.number === number)
        return {
          measurement: nowOf(measurement, now, Measurements.lookedAt),
          rounds: measurements.count(number),
          apart: measurements.rounds(number, DRAWN, 'pushed = 0'),
          beside: listed(measurements.ofGroup(group), now, 1).filter(
            (one) => one.number !== number,
          ),
          problem: problem === null || !isPart ? null : problemOf(problem, now),
          history: History.ofFact(sql, { measurement: path, name: 'measured' }),
        }
      },
    }
  },
} as const
