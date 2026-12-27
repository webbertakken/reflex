import { Column } from '@reflex/ledger'
import { DurableObject } from 'cloudflare:workers'
import type { Env } from './env.ts'
import { sqlOf } from './sql-of.ts'

/** The list of all projects, in the order in which they came. */
export class Projects extends DurableObject<Env> {
  readonly #sql = sqlOf(this.ctx.storage)

  constructor(...[ctx, env]: ConstructorParameters<typeof DurableObject<Env>>) {
    super(ctx, env)
    const older = `SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'products'`
    if (this.#sql.run(older).length > 0) this.#sql.run(`ALTER TABLE products RENAME TO projects`)
    this.#sql.run(
      `CREATE TABLE IF NOT EXISTS projects (nth INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE)`,
    )
  }

  add(name: string) {
    this.#sql.run(`INSERT INTO projects (name) VALUES (?) ON CONFLICT DO NOTHING`, name)
  }

  all() {
    return this.#sql
      .run(`SELECT name FROM projects ORDER BY nth`)
      .map((row) => Column.text(row, 'name'))
  }
}
