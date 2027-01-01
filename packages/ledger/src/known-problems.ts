import type { Vocabulary } from '@reflex/messages'
import { Recogniser, type KnownSentence } from '@reflex/problems'
import type { ProblemNow } from './repairs.ts'
import { Column, type Sql } from './sql.ts'

/** A row of a line whose known sentence belongs to a problem: docs/adr/0014-a-known-fault-is-its-problem.md. */
export const KnownProblems = {
  in: (
    sql: Sql,
    { sentences }: Pick<Vocabulary, 'sentences'>,
    find: (number: number) => ProblemNow | null,
  ) => {
    /** Made once a line is there, for it takes every sentence apart, and a hosted project has no lines. */
    let recogniser: ReturnType<typeof Recogniser.of> | null = null
    const recognise = (row: string): KnownSentence | null => {
      recogniser ??= Recogniser.of(sentences)
      return recogniser(row)
    }

    /** The number of the problem that a row belongs to. Of several with the same sentence it is the newest. */
    const numberOf = (row: string): number | null => {
      const sentence = recognise(row)
      if (sentence === null) return null

      const [found] = sql.run(
        `SELECT number FROM problems WHERE words = ? ORDER BY first DESC, number DESC LIMIT 1`,
        sentence.words,
      )
      return found === undefined ? null : Column.number(found, 'number')
    }

    return {
      numberOf,

      of: (row: string): ProblemNow | null => {
        const number = numberOf(row)
        return number === null ? null : find(number)
      },
    }
  },
} as const

export type KnownProblems = ReturnType<typeof KnownProblems.in>
