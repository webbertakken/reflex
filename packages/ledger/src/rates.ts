import { GoingOn, type Came } from '@reflex/problems'
import { Pauses } from './pauses.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** So long an error is kept, and what is older says nothing about how often it comes now. */
const MONTH = 30 * DAY

/** How many errors came in how long, the first of all left out: it only starts the clock. */
export type Rate = Came & {
  /** Whether they go on, and so need somebody now. */
  readonly goesOn: boolean
}

/** By the last day, or by the last 30 when nothing came in that; never by less than an hour. */
const rateIn = (row: Row, first: number, now: number): Rate => {
  const age = now - first
  // The stretch in which the last one came is over with its hour at the latest.
  const last = Column.number(row, 'last_began')
  const silentFor = Math.max(0, now - (last - (last % HOUR) + HOUR))
  const pause = Column.number(row, 'pause')
  const within = (span: number, came: string): Came => ({
    errors: Column.number(row, came) - (age <= span ? 1 : 0),
    during: Math.min(Math.max(age, HOUR), span),
    silentFor,
    ...(pause > 0 ? { pause } : {}),
  })

  const lately = within(DAY, 'in_a_day')
  const rate = lately.errors > 0 ? lately : within(MONTH, 'in_a_month')
  return { ...rate, goesOn: GoingOn.is(Column.number(row, 'in_a_day'), rate) }
}

/** How many of these errors each problem had in the last day and in the last 30, and its longest pause. */
const countedOf = (errors: string): string => `
  SELECT problem, sum(came - before_a_day) AS in_a_day, sum(came - before_a_month) AS in_a_month,
    max(last_began) AS last_began, max(coalesce(max(pause), 0), 0) AS pause
  FROM (
    SELECT problem, max(came) AS came, max(began) AS last_began, max(pause) AS pause,
      coalesce(max(came) FILTER (WHERE began < ?1), 0) AS before_a_day,
      coalesce(max(came) FILTER (WHERE began < ?2), 0) AS before_a_month
    FROM ${Pauses.withPauses(errors)} GROUP BY problem, version
  ) GROUP BY problem`

/** How often the errors of a problem come. */
export const Rates = {
  /** What was counted of every problem, as a table for a statement that is given these two moments first. */
  COUNTED: `counted AS (${countedOf('errors')})`,

  moments: (now: number) => [now - DAY, now - MONTH] as const,

  /** The rate that is told in a row of that table. */
  in: rateIn,

  of: (sql: Sql, problem: { readonly number: number; readonly first: number }, now: number) =>
    rateIn(
      onlyRow(
        sql.run(
          countedOf('(SELECT * FROM errors WHERE problem = ?3)'),
          ...Rates.moments(now),
          problem.number,
        ),
      ),
      problem.first,
      now,
    ),
} as const
