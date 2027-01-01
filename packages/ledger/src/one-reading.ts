import type { Row, Sql } from './sql.ts'

/** What is kept stays as it is. A statement that begins with `WITH` may also write. */
const onlyReads = (statement: string): boolean =>
  /^\s*(SELECT|WITH)\b/.test(statement) && !/\b(INSERT|UPDATE|DELETE)\b/.test(statement)

export type OneReading = Sql & {
  /** Does this work, in which the same question to the database is asked only once. */
  readonly atOnce: <Result>(work: () => Result) => Result
}

/**
 * A page has many parts, and several of them ask the same of a database, such as all that is known of a
 * problem. While they are made together they share each answer, until something is written.
 */
export const OneReading = {
  of: (sql: Sql): OneReading => {
    /** The answers by their statement and its values, or null while nobody does anything at once. */
    let answers: Map<string, Map<string, readonly Row[]>> | null = null

    return {
      run: (statement, ...values) => {
        if (answers === null) return sql.run(statement, ...values)

        const those = answers.get(statement)
        if (those === undefined && !onlyReads(statement)) {
          answers.clear()
          return sql.run(statement, ...values)
        }
        const asked = JSON.stringify(values)
        const known = those?.get(asked)
        if (known !== undefined) return known

        const rows = sql.run(statement, ...values)
        answers.set(statement, (those ?? new Map<string, readonly Row[]>()).set(asked, rows))
        return rows
      },

      whole: (work) => {
        try {
          return sql.whole(work)
        } catch (error) {
          // What was read after something was written is gone with that.
          answers?.clear()
          throw error
        }
      },

      atOnce: (work) => {
        if (answers !== null) return work()
        answers = new Map()
        try {
          return work()
        } finally {
          answers = null
        }
      },
    }
  },
} as const
