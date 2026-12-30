import type { ProblemInNews } from '@reflex/ledger'
import { Silence } from '@reflex/problems'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Quiet } from './quiet.ts'
import { State } from './state.ts'

const HOUR = 3_600_000

/** So many hours are compared with as many before them. */
const SPAN = 6

/** Fewer errors than this say nothing of the next. */
const FEWEST = 5

/** The square of 1.64: a difference beyond that many deviations is chance in one of twenty cases. */
const BEYOND_CHANCE = 2.7

const SAYS = {
  returns: 'It comes and goes',
  worse: 'Getting worse',
  better: 'Getting better',
  stopped: 'It stopped',
  older: 'Only in older versions',
  same: 'It goes on',
  once: 'Once so far',
  few: 'Now and then',
  quiet: 'None lately',
} as const

type Goes = keyof typeof SAYS | 'began'

/** Whether it still happens, and faster than before: docs/specs/004-interface-design/parts.md, "Whether it grows". */
export type Trend = {
  readonly goes: Goes
  readonly says: string
  /** The counts that it is made of. */
  readonly how: string
}

const sum = (counts: readonly number[]): number => counts.reduce((all, count) => all + count, 0)

const many = (count: number): string => (count === 0 ? 'none' : Count.inDigits(count))

const noneSince = (problem: ProblemInNews, clock: Clock): string =>
  `none since ${clock.moment(Quiet.since(problem, clock.now))}`

/** When the last one came. A ledger knows the hour of it, and no more. */
const lastOf = (silentFor: number): string =>
  silentFor < HOUR ? 'within the last hour' : `${Clock.span(silentFor)} ago`

/** How these hours compare with those before, by how much of each is over since the first error. */
const compared = (
  { lately, before }: { readonly lately: number; readonly before: number },
  { over, overBefore }: { readonly over: number; readonly overBefore: number },
  goesOn: boolean,
): keyof typeof SAYS => {
  const all = lately + before
  if (lately === 0 && !goesOn) return 'stopped'

  const share = over / (over + overBefore)
  const beyond = lately - all * share
  if (beyond ** 2 <= BEYOND_CHANCE * all * share * (1 - share)) return goesOn ? 'same' : 'few'
  return beyond > 0 ? 'worse' : 'better'
}

/** Whether what still comes is from versions before a repair, or before those that run without it. */
const isOfOlder = (problem: ProblemInNews): boolean =>
  ['being proven', 'proven'].includes(problem.standing.state) ||
  State.stopped(problem)?.is === 'only in older versions'

export const Trend = {
  of: (problem: ProblemInNews, clock: Clock): Trend => {
    const { errors, first, hours, standing, rate } = problem
    const { from, came } = hours
    const [lately, before] = [sum(came.slice(-SPAN)), sum(came.slice(-2 * SPAN, -SPAN))]
    const all = lately + before
    const isSilent = all >= FEWEST && Silence.isBeyondChance(rate)
    // The word is that of its harm, for both stand on the same pages.
    const hasStopped = errors > 1 && State.stopped(problem) !== null
    if (!isSilent && lately > 0 && isOfOlder(problem)) {
      return { goes: 'older', says: SAYS.older, how: `${many(lately)} in the last ${SPAN} hours` }
    }
    if (isSilent || hasStopped || (standing.state === 'proven' && lately === 0)) {
      return { goes: 'stopped', says: SAYS.stopped, how: noneSince(problem, clock) }
    }

    const last = lastOf(rate.silentFor)
    if (errors === 1) return { goes: 'once', says: SAYS.once, how: `it came ${last}` }
    if (Silence.isBetweenBursts(rate)) {
      return { goes: 'returns', says: SAYS.returns, how: noneSince(problem, clock) }
    }
    const since = from + (came.length - SPAN) * HOUR
    const overBefore = Math.min(SPAN, (since - first) / HOUR)
    // Hours are compared with one at least.
    if (overBefore < 1) {
      const says = `It began ${Clock.span(clock.now - first)} ago`
      return { goes: 'began', says, how: `the last one ${last}` }
    }
    if (all < FEWEST) {
      const goes = all === 0 ? 'quiet' : rate.goesOn ? 'same' : 'few'
      const counted = all === 0 ? '' : `${all} in 12 hours, `
      return { goes, says: SAYS[goes], how: `${counted}the last one ${last}` }
    }

    const over = (clock.now - since) / HOUR
    const goes = compared({ lately, before }, { over, overBefore }, rate.goesOn)
    const how =
      goes === 'stopped'
        ? noneSince(problem, clock)
        : `${many(lately)} in the last ${SPAN} hours, ${many(before)} in the ${SPAN} before`
    return { goes, says: SAYS[goes], how }
  },
} as const
