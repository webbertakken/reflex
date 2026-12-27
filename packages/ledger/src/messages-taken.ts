import { Day } from '@reflex/counting'
import { Column, type Sql } from './sql.ts'

/** How many messages came in a month, as `2026 * 12 + 11`, and how many more were refused. */
export type MessagesTaken = {
  readonly month: number
  readonly came: number
  readonly refused: number
}

/** The first thousand are counted one by one, and of more than that one in ten, and then in a hundred. */
const stepAt = (count: number): number => {
  if (count < 1000) return 1
  return count < 100_000 ? 10 : 100
}

/**
 * How many messages a project told: docs/specs/014-accounts/accounts.md, "What it may cost". Each
 * row that is written is paid for, so of many messages chance picks the ones that write, and each of
 * those stands for all of its step. A million is right to about one in a hundred.
 */
export const MessagesTaken = {
  in: (sql: Sql, chance: () => number) => {
    const of = (now: number): MessagesTaken => {
      const month = Day.month(Day.of(new Date(now)))
      const [row] = sql.run(`SELECT came, refused FROM messages WHERE month = ?`, month)
      return row === undefined
        ? { month, came: 0, refused: 0 }
        : { month, came: Column.number(row, 'came'), refused: Column.number(row, 'refused') }
    }

    const add = (what: 'came' | 'refused', now: number): void => {
      const { month, [what]: count } = of(now)
      const step = stepAt(count)
      if (chance() * step >= 1) return
      sql.run(
        `INSERT INTO messages (month, ${what}) VALUES (?1, ?2)
      ON CONFLICT DO UPDATE SET ${what} = ${what} + ?2`,
        month,
        step,
      )
    }

    return { of, add }
  },
} as const
