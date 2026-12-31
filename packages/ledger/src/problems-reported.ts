import { Task, type Act } from '@reflex/tasks'
import type { KnownProblems } from './known-problems.ts'
import type { Acted, ProblemNow, Refused, Repairs } from './repairs.ts'
import { ReportJoins } from './report-joins.ts'
import type { ReportWhole } from './reports-read.ts'
import type { Sql } from './sql.ts'

/** Without words to them whoever wrote about it would never hear of its repair. */
const refuseSilence = (wrote: number): Refused => ({
  refused: `${wrote === 1 ? 'somebody' : `${wrote} people`} wrote about it, so say what they read: --tell "<words>"`,
})

/** A problem that somebody is still asked to repair, or does. */
const IS_OPEN: ReadonlySet<ProblemNow['standing']['state']> = new Set([
  'new',
  'back',
  'waiting',
  'in hand',
])

/** Problems that people wrote about: docs/specs/016-reports/reports.md, "A report and its problem". */
export const ProblemsReported = {
  in: (sql: Sql, repairs: Pick<ReturnType<typeof Repairs.in>, 'act'>, known: KnownProblems) => {
    const joins = ReportJoins.in(sql)

    return {
      /** Does what an agent or a person does with its task. One repair answers everybody who wrote about it. */
      act: (number: number, act: Act, now: number): Acted | Refused => {
        const wrote = joins.countOf(number)
        if (wrote === 0) return repairs.act(number, act, now)
        if (act.does !== 'done') {
          const outcome = repairs.act(number, act, now)
          return 'refused' in outcome ? outcome : { ...outcome, tells: wrote }
        }

        const { tell, ...repaired } = act
        const { version } = act
        if (tell === undefined && joins.hasToTell(number)) return refuseSilence(wrote)
        const told = tell === undefined ? null : Task.toReporter({ words: tell, version })
        if (told !== null && 'refused' in told) return told
        const outcome = repairs.act(number, repaired, now)
        if ('refused' in outcome) return outcome

        joins.tellOf(number, { words: told?.words ?? null, version }, now)
        return { ...outcome, tells: wrote }
      },

      /** The open problem that the errors of a report tell of, for as long as it stands alone and nobody answered it. */
      mayGoWith: ({ errors, joined, stands }: ReportWhole): number | null => {
        if (joined !== null || (stands !== 'received' && stands !== 'back')) return null
        for (const { said } of errors) {
          const problem = known.of(said)
          if (problem !== null && IS_OPEN.has(problem.standing.state)) return problem.number
        }
        return null
      },
    }
  },
} as const
