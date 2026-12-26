import { Column } from '@reflex/ledger'
import { DurableObject } from 'cloudflare:workers'
import type { Env } from './env.ts'
import { sqlOf } from './sql-of.ts'

/** The list of all products, in the order in which they came. */
export class Products extends DurableObject<Env> {
  readonly #sql = sqlOf(this.ctx.storage)

  constructor(...[ctx, env]: ConstructorParameters<typeof DurableObject<Env>>) {
    super(ctx, env)
    this.#sql.run(
      `CREATE TABLE IF NOT EXISTS products (nth INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE)`,
    )
  }

  add(name: string) {
    this.#sql.run(`INSERT INTO products (name) VALUES (?) ON CONFLICT DO NOTHING`, name)
  }

  all() {
    return this.#sql
      .run(`SELECT name FROM products ORDER BY nth`)
      .map((row) => Column.text(row, 'name'))
  }
}
