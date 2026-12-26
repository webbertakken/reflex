import { Ledger } from '@reflex/ledger'
import { DurableObject, type Namespace } from 'cloudflare:workers'

/** A ledger whose every statement is counted, in the runtime that sends the bill. */
export class Meter extends DurableObject<unknown> {
  #written = 0
  #read = 0

  readonly #ledger = Ledger.open(
    {
      run: (statement, ...values) => {
        const cursor = this.ctx.storage.sql.exec(statement, ...values)
        const rows = cursor.toArray()
        this.#written += cursor.rowsWritten
        this.#read += cursor.rowsRead
        return rows
      },
      whole: (work) => this.ctx.storage.transactionSync(work),
    },
    { atHome: false },
  )

  /**
   * Takes a vocabulary, and a message with its moment on each line after it. Answers with the rows
   * that every one of them wrote and read.
   */
  async fetch(request: Request): Promise<Response> {
    const [vocabulary = '', ...told] = (await request.text()).split('\n')
    this.#ledger.publish(vocabulary, 0)

    const spent = told.map((line) => {
      this.#written = this.#read = 0
      const outcome = this.#ledger
        .kept()
        ?.take(line.slice(line.indexOf(' ') + 1), Number.parseInt(line, 10))
      if (!outcome || 'refused' in outcome) throw new Error(outcome?.refused ?? 'nothing is kept')
      return `${this.#written} ${this.#read}`
    })
    return new Response(spent.join('\n'))
  }
}

type Env = { readonly METER: Namespace<Meter> }

export default {
  fetch: (request: Request, env: Env): Promise<Response> =>
    env.METER.getByName('one').fetch(request),
}
