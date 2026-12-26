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

/** The row of a statement that always gives one. */
export const onlyRow = (rows: readonly Row[]): Row => {
  const [row, ...others] = rows
  if (row === undefined || others.length > 0) throw new Error(`${rows.length} rows, and not one`)
  return row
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

  /** One of these words, which the ledger itself wrote there. */
  oneOf: <const Word extends string>(row: Row, column: string, words: readonly Word[]): Word => {
    const word = words.find((one) => one === row[column])
    if (word === undefined) throw isNot(column, words.join(' or '))
    return word
  },

  /** What the ledger wrote there as JSON, once a look at it tells that it is that. */
  json: <T extends object>(row: Row, column: string, is: (value: object) => value is T): T => {
    const value: unknown = JSON.parse(Column.text(row, column))
    if (!(value instanceof Object && is(value))) throw isNot(column, 'JSON of its kind')
    return value
  },

  /** Null where nothing stands. */
  orNull: (row: Row, column: string): number | null =>
    row[column] === null ? null : Column.number(row, column),

  bytes: (row: Row, column: string): Uint8Array => {
    const value = row[column]
    if (!(value instanceof ArrayBuffer)) throw isNot(column, 'bytes')
    return new Uint8Array(value)
  },
} as const
