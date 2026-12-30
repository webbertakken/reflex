import type { ProjectEvent } from '@reflex/counting'
import { Called, type Vocabulary } from '@reflex/messages'
import { Task, type Act } from '@reflex/tasks'
import { EventsLately } from './events-lately.ts'
import { Events } from './events.ts'
import type { FactCounted, FactOfEvent, FactOfFault, FactOfProblem, FactOfUse } from './fact-at.ts'
import { History, type Happening } from './history.ts'
import { LeftEvents, type LeftEvent } from './left-events.ts'
import { NamesOfEvents } from './names-of-events.ts'
import type { AboutProblem } from './problems.ts'
import { Rates } from './rates.ts'
import { Repairs, type Done, type Refused } from './repairs.ts'
import { Repositories } from './repositories.ts'
import type { ByCause } from './runs.ts'
import { Column, type Sql } from './sql.ts'
import type { Users } from './users.ts'
import { Whys, type AboutEvent, type AboutFault, type WhyOfCounted } from './whys.ts'

/** Something bad, how often it came in the last 24 hours, and how it stands with leaving it. */
export type BadNow = { readonly lately: number; readonly left: LeftEvent | null }

/** A fact as it is now, and what somebody asked there last. */
export type FactNow = (
  | { readonly fact: FactOfProblem; readonly about: AboutProblem }
  | { readonly fact: FactOfFault; readonly about: AboutFault | null }
  | {
      readonly fact: FactOfEvent
      readonly about: AboutEvent
      /** Whether somebody left it as it is, or null where its makers do not call it bad. */
      readonly bad: BadNow | null
    }
  | { readonly fact: FactOfUse; readonly about: null }
) & {
  /** Who did what happened. Null for every other fact, and once it is on no list any more. */
  readonly by: ByCause | null
  readonly users: Vocabulary['users']
  /** What it says, or what it said last when it is not counted any more. */
  readonly value: number
  readonly isCounted: boolean
  readonly why: WhyOfCounted | null
  /** All that was done to it, and to those before it that an agent had. */
  readonly history: readonly Happening[]
}

const NOTHING = { by: null, fresh: null, cameBack: null, threeMonths: null }

const DONE: Done = { done: true }

/** What a page tells of a project as a number, each by its address. */
export const Facts = {
  in: (
    sql: Sql,
    vocabulary: Vocabulary,
    { used, isWhole, isWithin }: ReturnType<typeof Users.in>,
  ) => {
    const [repairs, whys] = [Repairs.in(sql, vocabulary), Whys.in(sql, vocabulary)]
    const [events, repositories] = [
      Events.in(sql, vocabulary.events),
      Repositories.in(sql, vocabulary.ways),
    ]

    const names = NamesOfEvents.in(sql, vocabulary.events, vocabulary.steps)
    const left = LeftEvents.in(sql)

    const latelyOf = (event: ProjectEvent, now: number): number =>
      Number(EventsLately.inADay(sql, now, [event]).get(event)?.count)

    const badOf = (event: ProjectEvent, now: number): BadNow | null =>
      Called.by(names.all()).event(event).more === 'bad'
        ? { lately: latelyOf(event, now), left: left.of(event) }
        : null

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

    /** What came by a way in, or null for what is none. */
    const byWay = ({ name, way }: FactOfUse, month: number): number | null => {
      const came = repositories.byWay(month).find((one) => one.way === (way ?? null))
      return (name === 'used' ? came?.repositories : came?.folders) ?? null
    }

    const ofUse = (fact: FactOfUse, now: number): number | null => {
      if (fact.way !== undefined || fact.name === 'folders') {
        const isCounted =
          vocabulary.users === 'repositories' && 'month' in fact && isWhole(fact, now)
        return isCounted ? byWay(fact, fact.month) : null
      }

      const { by, fresh, cameBack, threeMonths } = used(fact, vocabulary.users, now) ?? NOTHING
      return { used: by, new: fresh, 'came-back': cameBack, 'three-months': threeMonths }[fact.name]
    }

    const causesOf = (fact: FactOfEvent, now: number): ByCause | null =>
      events.isKnown(fact.event) && isWithin(fact, now) ? events.during(fact)(fact.event) : null

    const ofFault = (number: number): number | null => {
      const [row] = sql.run(`SELECT came FROM faults WHERE number = ?`, number)
      return row === undefined ? null : Column.number(row, 'came')
    }

    const valueOf = (fact: FactCounted, now: number): number | null => {
      if ('fault' in fact) return ofFault(fact.fault)
      if ('problem' in fact) return ofProblem(fact, now)
      if (!('event' in fact)) return ofUse(fact, now)

      const by = causesOf(fact, now)
      return by && Events.many(by)
    }

    return {
      /** A fact by its address, or null when the project tells of no such thing. */
      at: (fact: FactCounted, now: number): FactNow | null => {
        const [counted, why] = [valueOf(fact, now), whys.at(fact)]
        const value = counted ?? why?.value
        if (value === undefined) return null

        const { users } = vocabulary
        const by = 'event' in fact ? causesOf(fact, now) : null
        const said = {
          users,
          value,
          isCounted: counted !== null,
          by,
          why,
          history: History.ofFact(sql, fact),
        }
        if ('fault' in fact) return { fact, about: whys.aboutFault(fact.fault), ...said }
        if ('event' in fact) {
          return { fact, about: whys.aboutEvent(fact), bad: badOf(fact.event, now), ...said }
        }
        return 'problem' in fact
          ? { fact, about: whys.aboutProblem(fact.problem), ...said }
          : { fact, about: null, ...said }
      },

      /** Puts finding out why on the queue. Asking twice is asking once. */
      ask: (fact: FactCounted, now: number): Done | Refused => {
        const state = whys.at(fact)?.task.state
        if (state === 'waiting' || state === 'in hand') return DONE

        const value = valueOf(fact, now)
        if (value === null) return { refused: 'there is no such fact' }
        whys.ask(fact, value, now)
        // Whoever wants to know why leaves it no longer.
        if ('event' in fact) left.askAgain(fact.event)
        return DONE
      },

      /** Something bad may stay as it is, until it comes twice as often as now. */
      leave: ({ event }: FactOfEvent, now: number): Done | Refused => {
        const count = latelyOf(event, now)
        if (count === 0) return { refused: 'it did not come in the last 24 hours' }
        left.leave(event, { at: now, count })
        return DONE
      },

      /** Takes that back, or gives null where nobody left it. */
      askAgain: ({ event }: FactOfEvent): Done | null => {
        if (left.of(event) === null) return null
        left.askAgain(event)
        return DONE
      },

      /** What an agent or a person does with what was asked at a fact. */
      act: (fact: FactCounted, act: Act, now: number): { readonly task: Task } | Refused => {
        const why = whys.at(fact)
        if (why === null) return { refused: 'nobody asked why' }

        const outcome = Task.after(why.task, act, now)
        if ('task' in outcome) whys.keep(why, act, outcome.task, now)
        return outcome
      },
    }
  },
} as const
