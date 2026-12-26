import type { Sql } from '@reflex/ledger'
import type { DurableObject } from 'cloudflare:workers'

type Storage = ConstructorParameters<typeof DurableObject>[0]['storage']

/** The database of a Durable Object, as a ledger asks for it. */
export const sqlOf = (storage: Storage): Sql => ({
  run: (statement, ...values) => storage.sql.exec(statement, ...values).toArray(),
  whole: (work) => storage.transactionSync(work),
})
