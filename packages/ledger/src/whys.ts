import type { Vocabulary } from '@reflex/messages'
import type { KnownSentence } from '@reflex/problems'
import type { Task } from '@reflex/tasks'
import { FactAt } from './fact-at.ts'
import { Problems } from './problems.ts'
import { Column, type Row, type Sql } from './sql.ts'
import { Tasks, taskOf } from './tasks.ts'

export type WhyState =
  /** What is asked of a person. */
  | 'asking'
  /** What goes on without one. */
  | 'answered'
  | 'in hand'
  | 'waiting'

/** What somebody asked at a fact, and what came of it. */
export type WhyNow = {
  readonly fact: FactAt
  /** What the fact said when somebody asked, for its count goes on. */
  readonly value: number
  readonly asked: number
  readonly task: Task
}

/** What the errors of a problem say, or null for a fact that is about no problem. */
export type About = AboutProblem | null

export type AboutProblem = { readonly step: string; readonly sentence: KnownSentence | null }

export type WhyInNews = WhyNow & { readonly about: About }

export type WhyInState = {
  readonly all: number
  /** Those that were asked last. */
  readonly first: readonly WhyInNews[]
}

const factIn = (row: Row): FactAt => {
  const address = Column.text(row, 'fact')
  const fact = FactAt.read(address)
  if (fact === null) throw new Error(`${address} is the address of no fact`)
  return fact
}

export const whyIn = (row: Row): WhyNow => ({
  fact: factIn(row),
  value: Column.number(row, 'value'),
  asked: Column.number(row, 'put'),
  task: taskOf(row),
})

/** Null for what was answered before this moment, for that is told no more. */
const stateOf = ({ task }: WhyNow, since: number): WhyState | null => {
  if (task.state === 'in hand') return task.question?.chosen === null ? 'asking' : 'in hand'
  if (task.state === 'waiting') return 'waiting'
  return task.state === 'answered' && task.at >= since ? 'answered' : null
}

/** One that was taken back is as if it never was. */
const LAST = `SELECT max(id) FROM whys JOIN tasks USING (id)
  WHERE task ->> 'state' <> 'taken back'`

/** What people ask at the facts of a product, and what agents find out. */
export const Whys = {
  in: (sql: Sql, vocabulary: Vocabulary) => {
    const [problems, tasks] = [Problems.in(sql, vocabulary), Tasks.in(sql)]

    const aboutProblem = (number: number): AboutProblem => {
      const { step, sentence } = problems.get(number)
      return { step, sentence }
    }
    const about = (fact: FactAt): About => ('problem' in fact ? aboutProblem(fact.problem) : null)

    return {
      aboutProblem,

      /** The last that was asked at a fact, or null when nothing was. */
      at: (fact: FactAt): (WhyNow & { readonly id: number }) | null => {
        const [row] = sql.run(
          `SELECT id, value, put, fact, task FROM tasks JOIN whys USING (id)
          WHERE id = (${LAST} AND fact = ?)`,
          FactAt.address(fact),
        )
        return row === undefined ? null : { id: Column.number(row, 'id'), ...whyIn(row) }
      },

      ask: (fact: FactAt, value: number, now: number): void => {
        sql.run(
          `INSERT INTO whys (id, fact, value) VALUES (?, ?, ?)`,
          tasks.putWhy(now),
          FactAt.address(fact),
          value,
        )
      },

      keep: tasks.done,

      /** What was asked at the facts of a problem, the last one first. */
      ofProblem: (problem: number): readonly WhyInNews[] =>
        sql
          .run(
            `SELECT value, put, fact, task FROM tasks JOIN whys USING (id)
            WHERE id IN (${LAST} AND fact GLOB ? GROUP BY fact) ORDER BY id DESC`,
            `${problem}/*`,
          )
          .map((row) => ({ ...whyIn(row), about: aboutProblem(problem) })),

      /** What is open, and what was answered since a moment, with at most so many of each. */
      since: (since: number, most: number): { readonly [state in WhyState]: WhyInState } => {
        const last = sql
          .run(
            `SELECT value, put, fact, task FROM tasks JOIN whys USING (id)
            WHERE id IN (${LAST} GROUP BY fact) ORDER BY id DESC`,
          )
          .map(whyIn)
        const byState = Map.groupBy(last, (why) => stateOf(why, since))
        const standing = (state: WhyState): WhyInState => {
          const all = byState.get(state) ?? []
          return {
            all: all.length,
            first: all.slice(0, most).map((why) => ({ ...why, about: about(why.fact) })),
          }
        }

        return {
          asking: standing('asking'),
          answered: standing('answered'),
          'in hand': standing('in hand'),
          waiting: standing('waiting'),
        }
      },
    }
  },
} as const
