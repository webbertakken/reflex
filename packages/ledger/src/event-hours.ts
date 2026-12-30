import { Day, type ProjectEvent } from '@reflex/counting'
import { Column, type Sql } from './sql.ts'

const HOUR = 3_600_000

/** How many hours are told, of which the running one is the last. */
const HOURS = 24

/** How often each event came in each of the last hours, whoever did it, but for a test. */
export type LastHours = {
  /** When the first of them began. */
  readonly from: number
  /** Those that came at all. */
  readonly events: readonly { readonly event: ProjectEvent; readonly hours: readonly number[] }[]
}

export const EventHours = {
  in: (sql: Sql) => ({
    /** What each hour added to its day: what that had brought before the next one, less what it had before this. */
    last: (now: number): LastHours => {
      const from = now - (now % HOUR) - (HOURS - 1) * HOUR
      const rows = sql.run(
        `SELECT category, action, type, (day * 24 + hour) * ${HOUR} AS began,
          lead(sum, 1, whole) OVER (PARTITION BY day, category, action, type ORDER BY hour) - sum AS count
        FROM (SELECT day, category, action, type, hour,
            earlier.person + earlier.pipeline + earlier.agent AS sum,
            events.person + events.pipeline + events.agent AS whole
          FROM earlier JOIN events USING (day, category, action, type) WHERE day >= ?)`,
        Day.of(new Date(from)),
      )
      const each = new Map<string, { event: ProjectEvent; hours: number[] }>()
      for (const row of rows) {
        const nth = (Column.number(row, 'began') - from) / HOUR
        const count = Column.number(row, 'count')
        if (nth < 0 || count === 0) continue

        const type = Column.text(row, 'type')
        const [category, action] = [Column.text(row, 'category'), Column.text(row, 'action')]
        const event: ProjectEvent = type === '' ? [category, action] : [category, action, type]
        const key = JSON.stringify(event)
        const its = each.get(key) ?? { event, hours: Array.from({ length: HOURS }, () => 0) }
        its.hours[nth] = count
        each.set(key, its)
      }
      return { from, events: [...each.values()] }
    },
  }),
} as const
