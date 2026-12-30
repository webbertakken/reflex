import { Problem, Proof, Version } from '@reflex/problems'
import type { Task } from '@reflex/tasks'
import type { ProblemKept } from './problems.ts'
import { Column, type Row, type Sql } from './sql.ts'

const HOUR = 3_600_000

/** How many hours a chart shows until now: docs/specs/004-interface-design/parts.md, "The dots". */
const BEHIND = 24

/** The last 24 hours of a problem, of which the running one is the last. */
export type Hours = {
  /** When the first of them began. */
  readonly from: number
  /** How many errors came in each. */
  readonly came: readonly number[]
  /** How many more were to be expected in each, had its repair done nothing. */
  readonly missed: readonly number[]
}

type InHour = { readonly version: string; readonly hour: number; readonly count: number }

const inHour =
  (from: number) =>
  (row: Row): InHour => ({
    version: Column.text(row, 'version'),
    hour: Math.floor((Column.number(row, 'began') - from) / HOUR),
    count: Column.number(row, 'count'),
  })

const totalIn = (counted: readonly InHour[], hour: number): number =>
  counted.reduce((sum, one) => (one.hour === hour ? sum + one.count : sum), 0)

export const Hours = {
  in: (sql: Sql) => {
    const errorsOf = (problem: number, from: number): InHour[] =>
      sql
        .run(
          `SELECT version, began, came - coalesce(
            lag(came) OVER (PARTITION BY version ORDER BY began),
            (SELECT came FROM errors AS older
              WHERE problem = ?1 AND older.version = errors.version AND older.began < ?2
              ORDER BY older.began DESC LIMIT 1), 0) AS count
          FROM errors WHERE problem = ?1 AND began >= ?2`,
          problem,
          from,
        )
        .map(inHour(from))

    const runsIn = ({ place }: ProblemKept, from: number): InHour[] =>
      sql
        .run(
          `SELECT version, began, person + pipeline + agent - coalesce(
            lag(person + pipeline + agent) OVER (PARTITION BY version ORDER BY began),
            (SELECT person + pipeline + agent FROM runs AS older
              WHERE place = ?1 AND older.version = runs.version AND older.began < ?2
              ORDER BY older.began DESC LIMIT 1), 0) AS count
          FROM versions JOIN runs ON runs.place = versions.place AND version = name AND began >= ?2
          WHERE versions.place = ?1 AND heard >= ?2`,
          place,
          from,
        )
        .map(inHour(from))

    /**
     * What the versions with the repair would have brought, had it done nothing, less what they did
     * bring. All hours together are what the standing of the problem says was to be expected.
     */
    const missedOf = (problem: ProblemKept, repairedIn: string, errors: InHour[], from: number) => {
      const { versions } = problem
      const repaired = versions.find(({ version }) => version.name === repairedIn)?.version
      if (repaired === undefined) return () => 0

      const holding = new Set(
        versions
          .filter(({ version }) => Version.holds(version, repaired))
          .map(({ version }) => version.name),
      )
      const before = Problem.without(repaired, versions)
      const inIt = (counted: InHour[]) => counted.filter(({ version }) => holding.has(version))
      const [ran, came] = [inIt(runsIn(problem, from)), inIt(errors)]
      const having = versions.filter(
        ({ version, runs, errors: had }) => holding.has(version.name) && runs + had > 0,
      )
      const runsAfter = (hour: number) =>
        ran.reduce((sum, one) => (one.hour >= hour ? sum + one.count : sum), 0)
      const runsUntil = (hour: number) =>
        having.reduce((sum, { runs }) => sum + runs, 0) - runsAfter(hour)
      const told = having.flatMap((one) => one.told ?? [])
      const began = Math.min(...told.map((one) => one.from))
      const ended = Math.max(...told.map((one) => one.to))
      const lastedUntil = (hour: number) =>
        told.length === 0
          ? {}
          : { during: Math.max(0, Math.min(from + hour * HOUR, ended) - began) }
      const expectedUntil = (hour: number) =>
        Proof.expected(before, { runs: runsUntil(hour), ...lastedUntil(hour) })

      return (hour: number): number =>
        Math.max(0, expectedUntil(hour + 1) - expectedUntil(hour) - totalIn(came, hour))
    }

    return {
      of: (problem: ProblemKept, task: Task | null, now: number): Hours => {
        const from = now - (now % HOUR) - (BEHIND - 1) * HOUR
        const errors = errorsOf(problem.number, from)
        const missed =
          task?.state === 'repaired' ? missedOf(problem, task.version, errors, from) : () => 0
        const eachHour = Array.from({ length: BEHIND }, (_, hour) => hour)

        return {
          from,
          came: eachHour.map((hour) => totalIn(errors, hour)),
          missed: eachHour.map(missed),
        }
      },
    }
  },
} as const
