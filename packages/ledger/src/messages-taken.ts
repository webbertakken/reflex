import { Day } from '@reflex/counting'
import { Column, onlyRow, type Sql } from './sql.ts'

/** How many messages came in a month, as `2026 * 12 + 11`, and how many more were refused. */
export type MessagesTaken = {
  readonly month: number
  readonly came: number
  readonly refused: number
  /** The larger part of what came: with a key, or without one. Each may be as many as the most. */
  readonly nearest: number
}

/** What is counted by itself, so that nobody without a key can use up what is there for whoever has one. */
export type Taking = 'with key' | 'without key' | 'source maps'

/** That no more is taken before the next day begins, or the next month. */
export type TooMany = { readonly tooMany: 'today' | 'this month' }

/** Which part of a month may come without a key in one day, so that a flood costs that day alone. */
const IN_A_DAY = 1 / 20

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
    const sumOf = (what: 'came' | 'refused', kind: Taking, from: Day, until: Day): number =>
      Column.number(
        onlyRow(
          sql.run(
            `SELECT coalesce(sum(${what}), 0) AS n FROM messages WHERE kind = ? AND day >= ? AND day < ?`,
            kind,
            from,
            until,
          ),
        ),
        'n',
      )

    const inMonth = (what: 'came' | 'refused', kind: Taking, now: number): number => {
      const month = Day.month(Day.of(new Date(now)))
      return sumOf(what, kind, Day.firstOf(month), Day.firstOf(month + 1))
    }

    return {
      of: (now: number): MessagesTaken => {
        const all = (what: 'came' | 'refused') =>
          (['with key', 'without key'] as const).map((kind) => inMonth(what, kind, now))
        const [came, refused] = [all('came'), all('refused')]
        return {
          month: Day.month(Day.of(new Date(now))),
          came: came.reduce((sum, some) => sum + some, 0),
          refused: refused.reduce((sum, some) => sum + some, 0),
          nearest: Math.max(...came),
        }
      },

      /** Until when no more of this kind is taken, or null while there is room. */
      isFull: (kind: Taking, most: number, now: number): TooMany | null => {
        if (inMonth('came', kind, now) >= most) return { tooMany: 'this month' }
        const today = Day.of(new Date(now))
        return kind === 'without key' && sumOf('came', kind, today, today + 1) >= most * IN_A_DAY
          ? { tooMany: 'today' }
          : null
      },

      /** Counts one more, or as many as it stands for. */
      add: (what: 'came' | 'refused', kind: Taking, now: number, many = 1): void => {
        const step = stepAt(inMonth(what, kind, now))
        if (chance() * step >= 1) return
        sql.run(
          `INSERT INTO messages (kind, day, ${what}) VALUES (?1, ?2, ?3)
          ON CONFLICT DO UPDATE SET ${what} = ${what} + ?3`,
          kind,
          Day.of(new Date(now)),
          step * many,
        )
      },
    }
  },
} as const
