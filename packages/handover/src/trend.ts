import type { ProblemInNews } from '@reflex/ledger'
import { Silence } from '@reflex/problems'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'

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
  same: 'About the same',
  unclear: 'Too few to compare',
  quiet: 'None lately',
} as const

type Goes = keyof typeof SAYS

/** Whether errors come faster than before: docs/specs/004-interface-design/parts.md, "Whether it grows". */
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

/** How these hours compare with those before, of which the first have only begun in part. */
const compared = (lately: number, before: number, over: number): Goes => {
  const all = lately + before
  if (all === 0) return 'quiet'
  if (all < FEWEST) return 'unclear'
  if (lately === 0) return 'stopped'

  const share = over / (over + SPAN)
  const beyond = lately - all * share
  if (beyond ** 2 <= BEYOND_CHANCE * all * share * (1 - share)) return 'same'
  return beyond > 0 ? 'worse' : 'better'
}

export const Trend = {
  of: ({ hours: { from, came }, standing, rate }: ProblemInNews, clock: Clock): Trend => {
    const [lately, before] = [sum(came.slice(-SPAN)), sum(came.slice(-2 * SPAN, -SPAN))]
    const since = from + (came.length - SPAN) * HOUR
    const isSilent = lately + before >= FEWEST && Silence.isBeyondChance(rate)
    const goes =
      isSilent || (standing.state === 'proven' && lately === 0)
        ? 'stopped'
        : compared(lately, before, (clock.now - since) / HOUR)
    const then =
      isSilent && lately > 0
        ? `none since ${clock.moment(silentSince(clock.now, rate.silentFor))}`
        : `${many(before)} in the ${SPAN} hours before`

    return {
      goes,
      says: SAYS[goes],
      how:
        lately + before === 0
          ? `none since ${clock.moment(since - SPAN * HOUR)}`
          : `${many(lately)} since ${clock.moment(since)}, ${then}`,
    }
  },
} as const
