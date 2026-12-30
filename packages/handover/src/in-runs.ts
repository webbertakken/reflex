import type { ProblemInNews } from '@reflex/ledger'
import { Clock } from './clock.ts'
import { Count } from './count.ts'

/** How many of those who use a project meet an error. */
export type InRuns = {
  readonly says: string
  readonly how: string
  /** The same in the midst of a sentence, as in `about 1 in 49 visits`. */
  readonly within: string
  /** As in `49 visits`. */
  readonly among: string
  /** One in so many meets it. */
  readonly each: number
}

/** What a run is to whoever uses the project. What a server does by itself is among its requests (default). */
const RUN = { machine: 'run', browser: 'visit', server: 'request', measured: 'round' } as const

const total = (counts: readonly number[]): number => counts.reduce((sum, count) => sum + count, 0)

/** Two figures of a large number, for more would say that it is known better than it is. */
const roughly = (count: number): number =>
  count < 100 ? Math.round(count) : Number(count.toPrecision(2))

const saysOf = (errors: number, runs: number, run: string): string => {
  const each = roughly(runs / errors)
  if (each <= 1) return runs === 1 ? `The only ${run} so far` : `Nearly every ${run}`
  return `${errors === 1 ? '' : 'About '}1 in ${Count.of(each, run)}`
}

/** What it is that nobody used something since a moment. */
const NONE = {
  machine: 'nobody ran it since',
  browser: 'nobody visited since',
  server: 'nothing ran since',
  measured: 'no round came since',
} as const

/** Where a problem is, and whether a run is counted there. */
type Where = Pick<ProblemInNews, 'place' | 'isOutsideRuns'>

/** A single error says nothing of its own version, so it stands beside all that ran since that came out. */
const once = (versions: ProblemInNews['versions'], place: keyof typeof RUN): InRuns => {
  const since = versions.slice(versions.findIndex(({ errors }) => errors > 0))
  const runs = total(since.map((one) => one.runs))
  const says = saysOf(1, runs, RUN[place])
  return {
    says,
    how: `1 of ${Count.inDigits(runs)}, since the version that had it`,
    within: `${says.charAt(0).toLowerCase()}${says.slice(1)}`,
    among: Count.of(roughly(runs), RUN[place]),
    each: roughly(runs),
  }
}

/** How often it comes for whoever uses a project: docs/specs/004-interface-design/parts.md, "How many meet it". */
export const InRuns = {
  none: (place: keyof typeof NONE): string => NONE[place],

  /** As in `47 visits`. */
  many: (runs: number, place: keyof typeof RUN): string => Count.of(runs, RUN[place]),

  /** As in `47 visits`, or `9 hours` where its errors come in no run. */
  amid: (runs: number, during: number, { place, isOutsideRuns }: Where): string =>
    isOutsideRuns ? Clock.span(during) : InRuns.many(runs, place),

  /** Null where nobody counted the runs in which it comes. */
  of: (problem: Where & Pick<ProblemInNews, 'versions'>): InRuns | null => {
    const { versions, place, isOutsideRuns } = problem
    if (isOutsideRuns) return null
    const having = versions.filter(({ errors }) => errors > 0)
    const [errors, runs] = [
      total(having.map((one) => one.errors)),
      total(having.map((one) => one.runs)),
    ]
    // More errors than runs came in no run at all, as from a job of a server.
    const isApart = having.some(({ told }) => told !== undefined) && errors > runs
    if (runs === 0 || isApart) return null
    if (errors === 1) return once(versions, place)

    const met = `${Count.inDigits(Math.min(errors, runs))} of ${Count.inDigits(runs)}`
    const says = saysOf(errors, runs, RUN[place])
    const each = Math.max(1, roughly(runs / errors))
    return {
      says,
      how: `${met}, in versions with this error`,
      within: `${says.charAt(0).toLowerCase()}${says.slice(1)}`,
      among: Count.of(each, RUN[place]),
      each,
    }
  },
} as const
