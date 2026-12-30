import type { ProblemInNews } from '@reflex/ledger'
import { HowBad } from '@reflex/messages'
import { Silence } from '@reflex/problems'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, fact, Handover } from './handover.ts'
import { InHand } from './in-hand.ts'
import { InRuns } from './in-runs.ts'
import { Pressing } from './pressing.ts'
import { State } from './state.ts'
import { say, Wording } from './wording.ts'

const HOUR = 3_600_000

/** How bad a problem is for whoever uses the project: docs/specs/004-interface-design/parts.md, "The harm". */
export type Harm = {
  readonly is: 'goes on' | 'comes and goes' | 'now and then' | 'once' | 'stopped'
  readonly says: Wording
  /** How many meet it and when it came last, for where only its name stands. */
  readonly brief: Wording
}

const lately = ({ hours }: ProblemInNews): number =>
  hours.came.reduce((sum, count) => sum + count, 0)

/** As in `2½ hours ago`. By the hour nothing shorter is known. */
const agoOf = ({ rate: { silentFor } }: Pick<ProblemInNews, 'rate'>): string =>
  silentFor < HOUR ? 'within the last hour' : `${Clock.span(silentFor)} ago`

/** One in so many meets it. Where nobody knows of how many, it is not called broken, and else the worst. */
const eachOf = (problem: ProblemInNews): number => InRuns.of(problem)?.each ?? HowBad.UNKNOWN

const isOf = (problem: ProblemInNews): Harm['is'] => {
  if (problem.errors === 1) return 'once'
  if (State.stopped(problem) !== null) return 'stopped'
  if (Silence.isBetweenBursts(problem.rate)) return 'comes and goes'
  return problem.rate.goesOn ? 'goes on' : 'now and then'
}

/**
 * What somebody could not do, as in `somebody could not open a room`: by the word of whoever repaired
 * it, for that is the more exact one, or else of its makers. Theirs is of all that can go wrong at a
 * step, so it is not said of an error whose words say more. How many it hit is always counted.
 */
const whoCouldNot = ({ task, harm, sentence }: ProblemInNews): string | null => {
  if (task?.state === 'repaired' && task.noticed !== undefined) {
    return `somebody ${task.noticed}, says ${InHand.shortName(task.agent)}`
  }
  return harm === null || sentence !== null ? null : `somebody ${harm}`
}

/** Stands wherever a page says how errors stand, so that nobody has to guess it from that word. */
const lastOf = (problem: ProblemInNews): Wording => say`The last one came ${agoOf(problem)}`

const amongOf = (problem: ProblemInNews): string => {
  const met = InRuns.of(problem)
  return met === null || met.each === 1 ? '' : ` in ${met.among}`
}

/** How many come before what they could not do, for that can be any words, and as many as it takes. */
const inPeople = (problem: ProblemInNews): Wording | null => {
  const [who, met] = [whoCouldNot(problem), InRuns.of(problem)]
  if (who === null) return null
  if (problem.errors === 1) {
    return say`Once${amongOf(problem)}, ${agoOf(problem)}, ${who}.`
  }
  return met === null ? say`${capital(who)}.` : say`In ${met.within} ${who}.`
}

/** So many errors a burst has on average at least (default). */
const IN_A_BURST = 2

/**
 * In how many bursts they came in 24 hours, as in `, in two bursts`: that is what can be said where nobody
 * knows how many meet them. A new one begins after half of the longest pause (default).
 */
const burstsOf = (problem: ProblemInNews): string => {
  const { hours, rate } = problem
  const within = hours.came.flatMap((count, hour) => (count > 0 ? [hour] : []))
  const apart = (rate.pause ?? Infinity) / 2
  const begun = within.filter(
    (hour, nth) => nth === 0 || (hour - Number(within[nth - 1])) * HOUR > apart,
  ).length
  const isInBursts = begun > 1 && lately(problem) >= begun * IN_A_BURST
  return isInBursts ? `, in ${Count.inWords(begun)} bursts` : ''
}

/** How many errors came, and whether more do, or null where that is said in people already. */
const inErrors = (problem: ProblemInNews): Wording | null => {
  const [is, met, today] = [isOf(problem), InRuns.of(problem), lately(problem)]
  const isInPeople = whoCouldNot(problem) !== null
  if (is === 'once') {
    return isInPeople ? null : say`An error came once${amongOf(problem)}, ${agoOf(problem)}.`
  }

  const share = met === null ? burstsOf(problem) : isInPeople ? '' : `, ${met.within}`
  const many =
    today > 0
      ? say`${fact('errors', Count.of(today, 'error'))} in 24 hours${share}`
      : say`${fact('errors', Count.of(problem.errors, 'error'))}${share}`
  const told = say`${many}. ${lastOf(problem)}`
  if (is === 'goes on') return say`${told}, and more come.`
  return Silence.isBetweenBursts(problem.rate)
    ? say`${told}. It was quiet for ${Clock.span(problem.rate.pause)} before, and came back.`
    : say`${told}.`
}

const briefOf = (problem: ProblemInNews): Wording => {
  const met = InRuns.of(problem)
  if (problem.errors === 1) {
    const who = whoCouldNot(problem)
    return say`${capital(agoOf(problem))}${who === null ? '' : ` ${who}`}.`
  }
  const many =
    inPeople(problem) ??
    say`${Count.of(problem.errors, 'error')}${met === null ? '' : `, ${met.within}`}.`
  return say`${many} ${lastOf(problem)}.`
}

export const Harm = {
  each: eachOf,
  last: lastOf,

  /** When the last error of all of these came, as in `2½ hours ago`, or null of none. */
  lastOfAll: (problems: readonly ProblemInNews[]): string | null => {
    const [last] = problems.toSorted((one, other) => one.rate.silentFor - other.rate.silentFor)
    return last === undefined ? null : agoOf(last)
  },

  /** What somebody could not do, and how often, or null where nobody said so. */
  felt: (problem: ProblemInNews): Wording | null => {
    const [who, met] = [whoCouldNot(problem), InRuns.of(problem)]
    if (who === null) return null
    if (problem.errors === 1) return say`Once${amongOf(problem)} ${who}.`
    return say`${met ? `In ${met.within}` : capital(Count.of(problem.errors, 'time'))} ${who}.`
  },

  /**
   * The same in two parts: what somebody could not do, or what broke where nobody said so, and how
   * many errors that were.
   */
  told: (problem: ProblemInNews): { readonly what: Wording; readonly errors: Wording | null } => ({
    what: inPeople(problem) ?? Handover.heading(problem),
    errors: inErrors(problem),
  }),

  /** The same words on all pages: how many meet it, how often it came, and whether it goes on. */
  of: (problem: ProblemInNews): Harm => ({
    is: isOf(problem),
    says: Wording.after([inPeople(problem), inErrors(problem)]),
    brief: briefOf(problem),
  }),

  /**
   * Whether it goes on and hits so many that it is broken for them. Where nobody knows of how many, it
   * is only when nothing ran there at all.
   */
  isBroken: (problem: ProblemInNews, ran: number): boolean =>
    problem.rate.goesOn &&
    (eachOf(problem) <= HowBad.MANY || (InRuns.of(problem) === null && ran === 0)),

  /** What goes on for more than a very few first, then what else goes on, then what came more than once, and among those what most of them meet. */
  byWorst: (one: ProblemInNews, other: ProblemInNews): number =>
    Number(Pressing.goesOn(other)) - Number(Pressing.goesOn(one)) ||
    Number(other.rate.goesOn) - Number(one.rate.goesOn) ||
    Number(one.errors === 1) - Number(other.errors === 1) ||
    eachOf(one) - eachOf(other) ||
    lately(other) - lately(one),
} as const
