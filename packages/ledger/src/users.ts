import { Day, Tally, Visitor } from '@reflex/counting'
import type { Vocabulary } from '@reflex/messages'
import { Projects } from './projects.ts'
import { Runs } from './runs.ts'
import type { Sql } from './sql.ts'
import { Visitors } from './visitors.ts'

/** Who used a product in a month. What cannot be told, or is not counted, is null. */
export type Used = {
  readonly by: number | null
  /** The share of those of the month before who came again. */
  readonly cameBack: number | null
  readonly threeMonths: number | null
}

type Counted = Vocabulary['users']

const shareOf = (part: number | null, whole: number | null): number | null =>
  part === null || whole === null || whole === 0 ? null : part / whole

const beginOf = (month: number): number => Day.begins(Day.firstOf(month))

/** The first month that is seen whole by who began to look at this moment. */
const firstWhole = (began: number): number => Day.month(Day.of(new Date(began - 1))) + 1

/** Answers who used a product, in the way in which its makers count them. */
export const Users = {
  in: (sql: Sql, began: number) => {
    const isWhole = (month: number): boolean => month >= firstWhole(began)
    const { seenIn } = Projects.in(sql, {})
    const told = Visitors.in(sql).during
    const uniqueIn = (month: number): number => {
      const by = told(month)
      return Visitor.unique({
        fresh: by('Month.New'),
        returning: by('Month.Returning'),
        regained: by('Month.Regained'),
      })
    }

    const count = {
      projects: (month: number): Used => {
        const [now, before] = [seenIn(month), seenIn(month - 1)]
        return {
          by: Tally.projects(now),
          cameBack: shareOf(Tally.inEvery([before, now]), Tally.projects(before)),
          threeMonths: Tally.inEvery([seenIn(month - 2), before, now]),
        }
      },
      visitors: (month: number): Used => ({
        by: uniqueIn(month),
        cameBack: shareOf(told(month)('Month.Returning'), uniqueIn(month - 1)),
        threeMonths: told(month)('ThreeMonthsInARow'),
      }),
      visits: (month: number): Used => {
        const span = { from: beginOf(month), to: beginOf(month + 1) }
        const { person } = Runs.in(sql).during('browser', span)
        return { by: person, cameBack: null, threeMonths: null }
      },
    } as const satisfies Record<Counted, (month: number) => Used>

    return {
      /** Null for a month that was not seen whole, which would only tell too little. */
      used: (month: number, counted: Counted): Used | null => {
        if (!isWhole(month)) return null

        const { by, cameBack, threeMonths } = count[counted](month)
        return {
          by,
          cameBack: isWhole(month - 1) ? cameBack : null,
          threeMonths: isWhole(month - 2) ? threeMonths : null,
        }
      },
    }
  },
} as const
