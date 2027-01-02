/**
 * What Reflex uses of the runtime of a Worker, and no more: docs/adr/0006-one-worker-everywhere.md.
 * That it is so is proven in `workerd` itself, by `workerd.test.ts`.
 */
declare module 'cloudflare:workers' {
  type Kept = string | number | null | ArrayBuffer

  type DurableObjectState = {
    /** The name that it is asked for by. */
    readonly id: { readonly name?: string }
    /** Keeps it awake until this is over, though whoever asked has an answer already. */
    waitUntil(work: Promise<unknown>): void
    /** Whoever else asks waits until this is over. When it throws, the object begins anew. */
    blockConcurrencyWhile<Result>(work: () => Promise<Result>): Promise<Result>
    readonly storage: {
      readonly sql: {
        /** In bytes. */
        readonly databaseSize: number
        exec(
          statement: string,
          ...values: readonly (Kept | Uint8Array)[]
        ): {
          toArray(): { readonly [column: string]: Kept }[]
          /** How many rows it read and wrote, those of an index included: that is what is paid for. */
          readonly rowsRead: number
          readonly rowsWritten: number
        }
      }
      /** Does all of this work or, when it throws, nothing of it. */
      transactionSync<Result>(work: () => Result): Result
      getAlarm(): Promise<number | null>
      setAlarm(at: number): Promise<void>
      /** All that it keeps, and its alarm with that. Then it is as if it never was. */
      deleteAll(): Promise<void>
    }
  }

  export abstract class DurableObject<Env> {
    protected readonly ctx: DurableObjectState
    protected readonly env: Env
    constructor(ctx: DurableObjectState, env: Env)
  }

  /** What is called from elsewhere of a Durable Object answers later. */
  type Remote<Self> = {
    readonly [Method in keyof Self]: Self[Method] extends (...asked: infer Asked) => infer Answer
      ? (...asked: Asked) => Promise<Awaited<Answer>>
      : never
  }

  export type Namespace<Self> = { getByName(name: string): Remote<Self> }
}
