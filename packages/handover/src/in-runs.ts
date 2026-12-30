import type { ProblemInNews } from '@reflex/ledger'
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

/** How often it comes for whoever uses a project: docs/specs/004-interface-design/parts.md, "How many meet it". */
export const InRuns = {
  none: (place: keyof typeof NONE): string => NONE[place],

  /** As in `47 visits`. */
  many: (runs: number, place: keyof typeof RUN): string => Count.of(runs, RUN[place]),

  of: ({ versions, place }: Pick<ProblemInNews, 'versions' | 'place'>): InRuns | null => {
    const having = versions.filter(({ errors }) => errors > 0)
    const [errors, runs] = [
      total(having.map((one) => one.errors)),
      total(having.map((one) => one.runs)),
    ]
    // More errors than runs came in no run at all, as from a job of a server.
    const isApart = having.some(({ told }) => told !== undefined) && errors > runs
    if (runs === 0 || isApart) return null

    const met = `${Count.inDigits(Math.min(errors, runs))} of ${Count.inDigits(runs)}`
    const says = saysOf(errors, runs, RUN[place])
    const each = Math.max(1, roughly(runs / errors))
    return {
      says,
      how: `${met}, in the versions that have it`,
      within: `${says.charAt(0).toLowerCase()}${says.slice(1)}`,
      among: Count.of(each, RUN[place]),
      each,
    }
  },
} as const
