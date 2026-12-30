import { Column, onlyRow, type Sql } from './sql.ts'

const HOUR = 3_600_000

/** The errors of some problems, each stretch with how long none came before it, or null at the first. */
const withPauses = (errors: string): string => `(
    SELECT *, began - (former - former % ${HOUR} + ${HOUR}) AS pause FROM (
      SELECT *, lag(nullif(began, 0)) OVER (PARTITION BY problem ORDER BY began) AS former
      FROM ${errors}
    )
  )`

/** For how long errors stayed away before they came back: docs/specs/007-problems/problems.md, "What stopped". */
export const Pauses = {
  withPauses,

  /** The longest one of a problem, and 0 when there was none of an hour. */
  longest: (sql: Sql, problem: number): number =>
    Column.number(
      onlyRow(
        sql.run(
          `SELECT max(coalesce(max(pause), 0), 0) AS pause
          FROM ${withPauses('(SELECT * FROM errors WHERE problem = ?)')}`,
          problem,
        ),
      ),
      'pause',
    ),
} as const
