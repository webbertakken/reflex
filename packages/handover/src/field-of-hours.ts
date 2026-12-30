import type { GroupAnswer } from './group-answer.ts'
import type { NamedCount } from './happenings.ts'
import type { VitalSaid } from './vital-said.ts'

/** One thing by the hours, days or weeks in which it came. */
export type InField = Pick<NamedCount, 'name' | 'now' | 'each' | 'at'>

/**
 * Everything by when it came, for as long as nobody can say what is more or less than before: a
 * group with what it is made of, or a project with its groups.
 */
export type FieldOfHours = {
  readonly rows: readonly {
    readonly whole: Pick<InField, 'name' | 'now' | 'each'>
    readonly things: readonly InField[]
    readonly others: number
  }[]
  /** How many hours, days or weeks the oldest of them has. */
  readonly places: number
}

/** So many groups of a project stand among all projects. */
const MOST = 4

const placesOf = (rows: FieldOfHours['rows']): number =>
  Math.max(0, ...rows.map(({ whole }) => whole.each.length))

const cameIn = (answers: readonly GroupAnswer[]): readonly GroupAnswer[] =>
  answers.filter(({ now }) => now > 0)

export const FieldOfHours = {
  ofProject: (answers: readonly GroupAnswer[]): FieldOfHours => {
    const rows = cameIn(answers).map(({ name, now, each, most, others }) => ({
      whole: { name, now, each },
      things: most,
      others,
    }))
    return { rows, places: placesOf(rows) }
  },

  /** Of many projects each has its groups below it, in the order of their makers. */
  ofAll: (
    projects: readonly {
      readonly project: string
      readonly vital: VitalSaid
      readonly answers: readonly GroupAnswer[]
    }[],
  ): FieldOfHours => {
    const rows = projects.map(({ project, vital, answers }) => {
      const came = cameIn(answers)
      return {
        whole: { name: project, now: vital.now, each: vital.each },
        things: came.slice(0, MOST).map(({ name, now, each }) => ({ name, now, each, at: null })),
        others: Math.max(0, came.length - MOST),
      }
    })
    return { rows, places: placesOf(rows) }
  },
} as const
