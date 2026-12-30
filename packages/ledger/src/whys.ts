import type { ProjectEvent } from '@reflex/counting'
import { Called, type Vocabulary } from '@reflex/messages'
import type { Task } from '@reflex/tasks'
import {
  FactAt,
  FAULTS,
  type FactCounted,
  type FactOfEvent,
  type FactOfMeasurement,
} from './fact-at.ts'
import type { MeasuredWhen } from './measured-when.ts'
import { NamesOfEvents } from './names-of-events.ts'
import { Problems, type AboutProblem } from './problems.ts'
import { Column, type Row, type Sql } from './sql.ts'
import { Tasks, taskOf } from './tasks.ts'

export type WhyState =
  /** What is asked of a person. */
  | 'asking'
  /** What goes on without one. */
  | 'answered'
  | 'in hand'
  | 'waiting'

/** How it stands with the agent that somebody asked to look into a fault. */
export type StandingOfFault = (fault: number) => WhyState | null

type AskedAt = {
  /** What the fact said when somebody asked, for its count goes on. */
  readonly value: number
  readonly asked: number
  readonly task: Task
}

/** What somebody asked about what is measured, and what was measured then. */
export type WhyOfMeasurement = AskedAt & {
  readonly fact: FactOfMeasurement
  readonly measured: MeasuredWhen
}

export type WhyOfCounted = AskedAt & { readonly fact: FactCounted; readonly measured: null }

/** What somebody asked at a fact, and what came of it. */
export type WhyNow = WhyOfCounted | WhyOfMeasurement

/** What a fact is about, or null for who used a project, and for what is measured. */
export type About = AboutProblem | AboutFault | AboutEvent | null

/** What people call something that happens. */
export type AboutEvent = { readonly named: string }

/** The words of a fault that somebody asked an agent to look into. */
export type AboutFault = { readonly words: string }

export type WhyInNews = WhyNow & {
  /** A measurement says itself what it is. */
  readonly about: About
}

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

const isMeasured = (value: object): value is MeasuredWhen => 'wants' in value

const askedIn = (row: Row): AskedAt => ({
  value: Column.number(row, 'value'),
  asked: Column.number(row, 'put'),
  task: taskOf(row),
})

export const whyOfMeasurement = (fact: FactOfMeasurement, row: Row): WhyOfMeasurement => ({
  fact,
  measured: Column.json(row, 'measured', isMeasured),
  ...askedIn(row),
})

export const whyIn = (row: Row): WhyNow => {
  const fact = factIn(row)
  return 'measurement' in fact
    ? whyOfMeasurement(fact, row)
    : { fact, measured: null, ...askedIn(row) }
}

/** Null for what was answered, or done, before this moment, for that is told no more. */
const stateOf = ({ task }: WhyNow, since: number): WhyState | null => {
  if (task.state === 'in hand') return task.question?.chosen === null ? 'asking' : 'in hand'
  if (task.state === 'waiting') return 'waiting'
  return task.state !== 'taken back' && task.at >= since ? 'answered' : null
}

/** One that was taken back is as if it never was. */
export const LAST = `SELECT max(id) FROM whys JOIN tasks USING (id)
  WHERE task ->> 'state' <> 'taken back'`

/** What people ask at the facts of a project, and what agents find out. */
export const Whys = {
  in: (sql: Sql, vocabulary: Vocabulary) => {
    const [problems, tasks] = [Problems.in(sql, vocabulary), Tasks.in(sql)]
    const names = NamesOfEvents.in(sql, vocabulary.events, vocabulary.steps)

    const aboutProblem = (number: number): AboutProblem => {
      const { place, step, called, harm, file, sentence } = problems.get(number)
      return { place, step, called, harm, file, sentence }
    }
    /** Null once its last line was forgotten. */
    const aboutFault = (number: number): AboutFault | null => {
      const [row] = sql.run(`SELECT words FROM faults WHERE number = ?`, number)
      return row === undefined ? null : { words: Column.text(row, 'words') }
    }
    const aboutEvent = ({ event }: FactOfEvent): AboutEvent => ({
      named: Called.by(names.all()).event(event).name,
    })
    const about = (fact: FactAt): About => {
      if ('measurement' in fact) return null
      if ('fault' in fact) return aboutFault(fact.fault)
      if ('event' in fact) return aboutEvent(fact)
      return 'problem' in fact ? aboutProblem(fact.problem) : null
    }

    return {
      aboutProblem,

      aboutFault,

      aboutEvent,

      about,

      /** The last that was asked at a fact, or null when nothing was. */
      at: (fact: FactCounted): (WhyOfCounted & { readonly id: number }) | null => {
        const [row] = sql.run(
          `SELECT id, value, put, task FROM tasks JOIN whys USING (id)
          WHERE id = (${LAST} AND fact = ?)`,
          FactAt.address(fact),
        )
        return row === undefined
          ? null
          : { id: Column.number(row, 'id'), fact, measured: null, ...askedIn(row) }
      },

      ask: (fact: FactCounted, value: number, now: number): void => {
        sql.run(
          `INSERT INTO whys (id, fact, value) VALUES (?, ?, ?)`,
          tasks.putAtFact('why', now),
          FactAt.address(fact),
          value,
        )
      },

      /** What was asked last about an event, on whichever day, or null when nothing was. */
      ofEvent: (event: ProjectEvent): WhyInNews | null => {
        const [row] = sql.run(
          `SELECT value, put, fact, measured, task FROM tasks JOIN whys USING (id)
          WHERE id = (${LAST} AND substr(fact, instr(fact, '/') + 1) = ?)`,
          FactAt.behind({ name: 'happened', event }),
        )
        if (row === undefined) return null
        const why = whyIn(row)
        return { ...why, about: about(why.fact) }
      },

      keep: tasks.done,

      /** What was asked at the facts of a problem, the last one first. */
      ofProblem: (problem: number): readonly WhyInNews[] =>
        sql
          .run(
            `SELECT value, put, fact, measured, task FROM tasks JOIN whys USING (id)
            WHERE id IN (${LAST} AND fact GLOB ? GROUP BY fact) ORDER BY id DESC`,
            `${problem}/*`,
          )
          .map((row) => ({ ...whyIn(row), about: aboutProblem(problem) })),

      /** How it stands with each fault by its number, or null where nobody had it looked into. */
      ofFaults: (): StandingOfFault => {
        const rows = sql.run(
          `SELECT value, put, fact, measured, task FROM tasks JOIN whys USING (id)
          WHERE id IN (${LAST} AND fact GLOB '${FAULTS}/*' GROUP BY fact)`,
        )
        const states = new Map(
          rows.map((row) => [Column.text(row, 'fact'), stateOf(whyIn(row), 0)]),
        )
        return (fault) => states.get(FactAt.address({ fault, name: 'lines' })) ?? null
      },

      /** What is open, and what was answered since a moment, with at most so many of each. */
      since: (since: number, most: number): { readonly [state in WhyState]: WhyInState } => {
        const last = sql
          .run(
            `SELECT value, put, fact, measured, task FROM tasks JOIN whys USING (id)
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
