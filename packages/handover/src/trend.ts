import type { ProblemInNews } from '@reflex/ledger'
import { Silence } from '@reflex/problems'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { State } from './state.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** So many hours are compared with as many before them. */
const SPAN = 6

/** Fewer errors than this say nothing of the next. */
const FEWEST = 5

/** The square of 1.64: a difference beyond that many deviations is chance in one of twenty cases. */
const BEYOND_CHANCE = 2.7

const SAYS = {
  worse: 'Getting worse',
  better: 'Getting better',
  stopped: 'It stopped',
  older: 'Only in older versions',
  same: 'It goes on',
  once: 'Once so far',
  few: 'Now and then',
  quiet: 'None lately',
} as const

type Goes = keyof typeof SAYS

/** Whether it still happens, and faster than before: docs/specs/004-interface-design/parts.md, "Whether it grows". */
export type Trend = {
  readonly goes: Goes
  readonly says: string
  /** The counts that it is made of. */
  readonly how: string
}

const sum = (counts: readonly number[]): number => counts.reduce((all, count) => all + count, 0)

const many = (count: number): string => (count === 0 ? 'none' : Count.inDigits(count))

/** The hour after which none came. The ledger looked a moment later than the clock of the page. */
const silentSince = (now: number, silentFor: number): number =>
  Math.round((now - silentFor) / MINUTE) * MINUTE

/** When the last one came. A ledger knows the hour of it, and no more. */
const lastOf = (silentFor: number): string =>
  silentFor < HOUR ? 'within the last hour' : `${Clock.span(silentFor)} ago`

/** How these hours compare with those before, of which the first have only begun in part. */
const compared = (lately: number, before: number, over: number): Goes => {
  const all = lately + before
  if (lately === 0) return 'stopped'

  const share = over / (over + SPAN)
  const beyond = lately - all * share
  if (beyond ** 2 <= BEYOND_CHANCE * all * share * (1 - share)) return 'same'
  return beyond > 0 ? 'worse' : 'better'
}

/** Whether what still comes is from versions before a repair, or before those that run without it. */
const isOfOlder = (problem: ProblemInNews): boolean =>
  ['being proven', 'proven'].includes(problem.standing.state) ||
  State.stopped(problem)?.is === 'only in older versions'

export const Trend = {
  of: (problem: ProblemInNews, clock: Clock): Trend => {
    const { errors, hours, standing, rate } = problem
    const { from, came } = hours
    const [lately, before] = [sum(came.slice(-SPAN)), sum(came.slice(-2 * SPAN, -SPAN))]
    const since = from + (came.length - SPAN) * HOUR
    const isSilent = lately + before >= FEWEST && Silence.isBeyondChance(rate)
    const all = lately + before
    const hasStopped = isSilent || (standing.state === 'proven' && lately === 0)
    if (!isSilent && lately > 0 && isOfOlder(problem)) {
      const how = `${many(lately)} in the last ${SPAN} hours`
      return { goes: 'older', says: SAYS.older, how }
    }
    if (!hasStopped && all < FEWEST) {
      const last = lastOf(rate.silentFor)
      if (errors === 1) return { goes: 'once', says: SAYS.once, how: `it came ${last}` }
      const goes = all === 0 ? 'quiet' : 'few'
      const counted = all === 0 ? '' : `${all} in 12 hours, `
      return { goes, says: SAYS[goes], how: `${counted}the last one ${last}` }
    }

    const goes = hasStopped ? 'stopped' : compared(lately, before, (clock.now - since) / HOUR)
    const how =
      goes === 'stopped'
        ? `none since ${clock.moment(silentSince(clock.now, rate.silentFor))}`
        : `${many(lately)} in the last ${SPAN} hours, ${many(before)} in the ${SPAN} before`
    return { goes, says: SAYS[goes], how }
  },
} as const
