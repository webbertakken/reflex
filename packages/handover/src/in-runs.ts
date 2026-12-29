import type { InVersion } from '@reflex/problems'
import { Count } from './count.ts'

/** In how many runs an error comes, and which runs those are. */
export type InRuns = { readonly says: string; readonly how: string }

const total = (counts: readonly number[]): number => counts.reduce((sum, count) => sum + count, 0)

/** Two figures of a large number, for more would say that it is known better than it is. */
const roughly = (count: number): number =>
  count < 100 ? Math.round(count) : Number(count.toPrecision(2))

const saysOf = (errors: number, runs: number): string => {
  if (errors === 1) return runs === 1 ? 'In its only run' : `1 in ${Count.of(runs, 'run')}`
  const each = roughly(runs / errors)
  return each <= 1 ? 'In about every run' : `About 1 in ${Count.of(each, 'run')}`
}

/** How often it comes for whoever runs a project: docs/specs/004-interface-design/parts.md, "Whether it grows". */
export const InRuns = {
  of: (versions: readonly InVersion[]): InRuns | null => {
    const having = versions.filter(({ errors }) => errors > 0)
    const [errors, runs] = [
      total(having.map((one) => one.errors)),
      total(having.map((one) => one.runs)),
    ]
    // More errors than runs came in no run at all, as from a job of a server.
    const isApart = having.some(({ told }) => told !== undefined) && errors > runs
    return runs === 0 || isApart
      ? null
      : { says: saysOf(errors, runs), how: 'of the versions that have it' }
  },
} as const
