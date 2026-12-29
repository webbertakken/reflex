import { DatabaseSync } from 'node:sqlite'
import type { Row, Sql, Value } from './sql.ts'

/** Durable Objects give bytes as an `ArrayBuffer`, and Node as a `Uint8Array`. */
const asDurableObjectsDo = (value: Value): Row[string] =>
  value instanceof Uint8Array ? Uint8Array.from(value).buffer : value

/** What one statement may hold in a Durable Object: https://developers.cloudflare.com/durable-objects/platform/limits/. */
const LIMITS = {
  column: 100,
  sqlLength: 100_000,
  variableNumber: 100,
  functionArg: 32,
  likePatternLength: 50,
}

/** A database in memory for a test, which answers as that of a Durable Object does. */
export const memory = (): Sql => {
  const database = new DatabaseSync(':memory:', { limits: LIMITS })

  return {
    run: (statement, ...values) =>
      database
        .prepare(statement)
        .all(...values)
        .map((row) =>
          Object.fromEntries(
            Object.entries(row).map(([name, value]) => [name, asDurableObjectsDo(value)]),
          ),
        ),

    whole: (work) => {
      database.exec('BEGIN')
      try {
        const result = work()
        database.exec('COMMIT')
        return result
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    },
  }
}
