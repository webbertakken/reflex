export type Value = string | number | null | Uint8Array

export type Row = { readonly [column: string]: string | number | null | ArrayBuffer }

/**
 * What a ledger asks of its database. A Durable Object can do it, and so can any other SQLite, for
 * a ledger knows nothing of Cloudflare.
 */
export type Sql = {
  /** Runs one statement, and gives the rows that it answers with. */
  readonly run: (statement: string, ...values: readonly Value[]) => readonly Row[]
  /** Does all of this work or, when it fails, nothing of it. */
  readonly whole: <Result>(work: () => Result) => Result
}

const isNot = (column: string, what: string): Error => new TypeError(`${column} is no ${what}`)

/** Reads a column of a row as what it has to be, so that a wrong statement fails at once. */
export const Column = {
  number: (row: Row, column: string): number => {
    const value = row[column]
    if (typeof value !== 'number') throw isNot(column, 'number')
    return value
  },

  text: (row: Row, column: string): string => {
    const value = row[column]
    if (typeof value !== 'string') throw isNot(column, 'text')
    return value
  },

  bytes: (row: Row, column: string): Uint8Array => {
    const value = row[column]
    if (!(value instanceof ArrayBuffer)) throw isNot(column, 'bytes')
    return new Uint8Array(value)
  },
} as const
