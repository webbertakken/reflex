/** What the tests use of Node: the packages themselves know nothing of it. */
declare module 'node:sqlite' {
  type Value = string | number | null | Uint8Array

  export class DatabaseSync {
    constructor(path: string, options?: { readonly limits?: { readonly [limit: string]: number } })
    exec(statements: string): void
    prepare(statement: string): {
      all(...values: readonly Value[]): { readonly [column: string]: Value }[]
    }
  }
}
