import { Day } from '@reflex/counting'
import type { Vocabulary } from '@reflex/messages'
import { Problem } from '@reflex/problems'
import { Hours } from './hours.ts'
import { Problems } from './problems.ts'
import { Repairs, type Happened, type ProblemNow } from './repairs.ts'
import { Runs } from './runs.ts'
import { Column, type Row, type Sql } from './sql.ts'
import { taskIn, type TaskKept } from './tasks.ts'
import type { Asking } from './trusts.ts'
import type { Users, Used } from './users.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** So long an error is kept, and what is older says nothing about how often it comes now. */
const MONTH = 30 * DAY

export type ProblemState =
  /** What is asked of a person. */
  | 'new'
  | 'asking'
  | 'back'
  /** What goes on without one. */
  | 'proven'
  | 'repaired'
  | 'in hand'
  | 'waiting'

/** How many errors came in how long, the first of all left out: it only starts the clock. */
export type Rate = { readonly errors: number; readonly during: number }

export type ProblemInNews = ProblemNow & { readonly rate: Rate; readonly hours: Hours }

/** What a product has to tell to somebody who was away since a moment. */
export type News = Happened & {
  readonly users: Vocabulary['users']
  readonly lastMessage: number | null
  readonly problems: {
    readonly [state in ProblemState]: {
      readonly all: number
      /** Those that cost the most by waiting; or, of the proven ones, those proven last. */
      readonly first: readonly ProblemInNews[]
    }
  }
  /** The kinds of repair that ask whether the next may go without a person. */
  readonly trusts: readonly Asking[]
  /** Who used it in the last whole month, or null when that was not seen whole. */
  readonly used: Used | null
}

type Candidate = {
  readonly number: number
  readonly state: ProblemState | null
  readonly rate: Rate
  readonly proven: number | null
}

const stateOf = (kept: TaskKept | null, isAlive: boolean): ProblemState | null => {
  if (kept === null || kept.failed !== null) {
    if (!isAlive) return null
    return kept === null ? 'new' : 'back'
  }
  if (kept.proven !== null) return 'proven'

  const { task } = kept
  if (task.state === 'in hand') return task.question?.chosen === null ? 'asking' : 'in hand'
  return task.state === 'waiting' ? 'waiting' : 'repaired'
}

/** By the last day, or by the last 30 when nothing came in that; never by less than an hour. */
const rateIn = (row: Row, now: number): Rate => {
  const age = now - Column.number(row, 'first')
  const within = (span: number, came: string): Rate => ({
    errors: Column.number(row, came) - (age <= span ? 1 : 0),
    during: Math.min(Math.max(age, HOUR), span),
  })

  const lately = within(DAY, 'in_a_day')
  return lately.errors > 0 ? lately : within(MONTH, 'in_a_month')
}

const costOf = ({ rate: { errors, during } }: Candidate): number => errors / during

export const News = {
  in: (sql: Sql, vocabulary: Vocabulary, { used }: ReturnType<typeof Users.in>) => {
    const { sentenceOf } = Problems.in(sql, vocabulary)
    const { get, happened, trusts } = Repairs.in(sql, vocabulary)
    const hours = Hours.in(sql)

    /** Every problem that is not only counted, and was not proven before this moment. */
    const candidates = (since: number, now: number): Candidate[] =>
      sql
        .run(
          `WITH in_versions AS (
            SELECT problem, max(came) AS came,
              coalesce(max(came) FILTER (WHERE began < ?2), 0) AS before_a_day,
              coalesce(max(came) FILTER (WHERE began < ?3), 0) AS before_a_month
            FROM errors GROUP BY problem, version
          ), counted AS (
            SELECT problem, sum(came - before_a_day) AS in_a_day,
              sum(came - before_a_month) AS in_a_month
            FROM in_versions GROUP BY problem
          )
          SELECT number, words, first, in_a_day, in_a_month, tasks.*
          FROM problems JOIN counted ON counted.problem = number
          LEFT JOIN tasks ON tasks.id = (SELECT max(id) FROM tasks
            WHERE tasks.problem = number AND task ->> 'state' <> 'taken back')
          WHERE only_counted = 0 AND (proven IS NULL OR failed IS NOT NULL OR proven >= ?1)`,
          since,
          now - DAY,
          now - MONTH,
        )
        .filter((row) => Problem.isMadeBy(sentenceOf(Column.text(row, 'words'))))
        .map((row) => {
          const kept = row['id'] === null ? null : taskIn(row)
          return {
            number: Column.number(row, 'number'),
            state: stateOf(kept, Column.number(row, 'in_a_month') > 0),
            rate: rateIn(row, now),
            proven: kept?.proven ?? null,
          }
        })

    return {
      of: (since: number, now: number, most: number): News => {
        const byState = Map.groupBy(candidates(since, now), ({ state }) => state)
        const standing = (state: ProblemState) => {
          const all = byState.get(state) ?? []
          const inOrder = all.toSorted(
            (one, other) =>
              Number(other.proven) - Number(one.proven) ||
              costOf(other) - costOf(one) ||
              one.number - other.number,
          )
          return {
            all: all.length,
            first: inOrder.slice(0, most).map(({ number, rate }) => {
              const problem = get(number)
              return { ...problem, rate, hours: hours.of(problem, problem.task, now) }
            }),
          }
        }

        return {
          users: vocabulary.users,
          lastMessage: Runs.in(sql).lastMessage(),
          ...happened(since),
          problems: {
            new: standing('new'),
            asking: standing('asking'),
            back: standing('back'),
            proven: standing('proven'),
            repaired: standing('repaired'),
            'in hand': standing('in hand'),
            waiting: standing('waiting'),
          },
          trusts: trusts(),
          used: used(Day.month(Day.of(new Date(now))) - 1, vocabulary.users),
        }
      },
    }
  },
} as const
