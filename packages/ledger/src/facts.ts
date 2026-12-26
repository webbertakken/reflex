import { Day } from '@reflex/counting'
import type { Vocabulary } from '@reflex/messages'
import { Task, type Act } from '@reflex/tasks'
import type { FactAt, FactOfMonth, FactOfProblem } from './fact-at.ts'
import { Rates } from './rates.ts'
import { Repairs, type Done, type Refused } from './repairs.ts'
import type { Sql } from './sql.ts'
import type { Users } from './users.ts'
import { Whys, type About, type WhyNow } from './whys.ts'

/** A fact as it is now, and what somebody asked there last. */
export type FactNow = {
  readonly fact: FactAt
  readonly users: Vocabulary['users']
  /** What it says, or what it said last when it is not counted any more. */
  readonly value: number
  readonly isCounted: boolean
  readonly about: About
  readonly why: WhyNow | null
}

const DONE: Done = { done: true }

/** What a page tells of a product as a number, each by its address. */
export const Facts = {
  in: (sql: Sql, vocabulary: Vocabulary, { used }: ReturnType<typeof Users.in>) => {
    const [repairs, whys] = [Repairs.in(sql, vocabulary), Whys.in(sql, vocabulary)]

    const ofProblem = ({ problem: number, name }: FactOfProblem, now: number): number | null => {
      const problem = repairs.find(number)
      if (problem === null) return null

      const { standing } = problem
      if (name === 'errors') return problem.errors
      if (name === 'versions') return problem.versions.filter(({ errors }) => errors > 0).length
      if (name === 'runs') return standing.state === 'being proven' ? standing.runs : null
      if (name === 'after-repair') return standing.state === 'back' ? standing.came : null
      if (name === 'expected') return 'expected' in standing ? standing.expected : null

      const { errors, during } = Rates.of(sql, problem, now)
      return errors > 0 ? errors / during : null
    }

    const ofMonth = ({ month, name }: FactOfMonth, now: number): number | null => {
      // A month that is not over is told nowhere, for it would look like a bad one.
      if (month >= Day.month(Day.of(new Date(now)))) return null

      const who = used(month, vocabulary.users)
      if (name === 'used') return who?.by ?? null
      return (name === 'came-back' ? who?.cameBack : who?.threeMonths) ?? null
    }

    const valueOf = (fact: FactAt, now: number): number | null =>
      'problem' in fact ? ofProblem(fact, now) : ofMonth(fact, now)

    return {
      /** A fact by its address, or null when the product tells of no such thing. */
      at: (fact: FactAt, now: number): FactNow | null => {
        const [counted, why] = [valueOf(fact, now), whys.at(fact)]
        const value = counted ?? why?.value
        if (value === undefined) return null

        const [{ users }, about] = [vocabulary, whys.about(fact)]
        return { fact, users, value, isCounted: counted !== null, about, why }
      },

      /** Puts finding out why on the queue. Asking twice is asking once. */
      ask: (fact: FactAt, now: number): Done | Refused => {
        const state = whys.at(fact)?.task.state
        if (state === 'waiting' || state === 'in hand') return DONE

        const value = valueOf(fact, now)
        if (value === null) return { refused: 'there is no such fact' }
        whys.ask(fact, value, now)
        return DONE
      },

      /** What an agent or a person does with what was asked at a fact. */
      act: (fact: FactAt, act: Act, now: number): { readonly task: Task } | Refused => {
        const why = whys.at(fact)
        if (why === null) return { refused: 'nobody asked why' }

        const outcome = Task.after(why.task, act, now)
        if ('task' in outcome) whys.keep(why, act, outcome.task, now)
        return outcome
      },
    }
  },
} as const
