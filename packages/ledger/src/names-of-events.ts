import { ProjectEvent, type EventList } from '@reflex/counting'
import { EventNames } from '@reflex/messages'
import type { Refused } from './repairs.ts'
import { Column, type Sql } from './sql.ts'

/** A page is one step, with a slash at its end or without. */
const asStep = (path: string): string => path.replace(/(?<=.)\/$/, '')

type StepCalled = {
  readonly name: string
  readonly harm: string | null
  readonly outsideRuns: boolean
}

/** What each step is called: by a name of its own, or as the one page of a site that it is. */
const stepsIn = ({ names, steps = [] }: EventNames): ReadonlyMap<string, StepCalled> =>
  new Map([
    ...names.flatMap(({ events, name }) => {
      const [event, ...others] = events
      const path = event?.[0] === 'visit' ? event[2] : undefined
      return path !== undefined && others.length === 0
        ? [[asStep(path), { name, harm: null, outsideRuns: false }] as const]
        : []
    }),
    ...steps.flatMap(({ steps: those, name, harm = null, outsideRuns = false }) =>
      those.map((step) => [asStep(step), { name, harm, outsideRuns }] as const),
    ),
  ])

/** How many events there are, and those for which no name stands. */
export type Named = { readonly events: number; readonly without: readonly ProjectEvent[] }

const NONE: EventNames = { names: [], groups: [] }

const isThem = (value: object): value is EventNames => 'names' in value && 'groups' in value

/** What was read out of a text. */
type Read = { readonly text: string; readonly names: EventNames }

/** What the makers call these events and steps: docs/specs/006-counting/names.md. */
export const NamesOfEvents = {
  in: (sql: Sql, list: EventList, steps: readonly string[]) => {
    let last: Read | null = null
    return {
      /** Takes them in the place of all that were there. */
      take: (text: string): Named | Refused => {
        const reading = EventNames.read(text, list, steps)
        if ('refused' in reading) return reading

        sql.run(
          `INSERT INTO names (only, names) VALUES (1, ?)
        ON CONFLICT DO UPDATE SET names = excluded.names`,
          JSON.stringify(reading.read),
        )
        sql.run(`DELETE FROM steps_called`)
        for (const [step, { name, harm, outsideRuns }] of stepsIn(reading.read)) {
          sql.run(
            `INSERT INTO steps_called (step, name, harm, outside_runs) VALUES (?, ?, ?, ?)`,
            step,
            name,
            harm,
            outsideRuns ? 1 : null,
          )
        }
        return {
          events: ProjectEvent.all(list).length,
          without: EventNames.without(reading.read, list),
        }
      },

      /** The very same for as long as nobody gives others, so that what is made of them can stay as well. */
      all: (): EventNames => {
        const [row] = sql.run(`SELECT names FROM names`)
        if (row === undefined) return NONE

        const text = Column.text(row, 'names')
        if (last?.text !== text) last = { text, names: Column.json(row, 'names', isThem) }
        return last.names
      },
    }
  },
} as const
