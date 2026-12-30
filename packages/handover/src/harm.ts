import type { ProblemInNews } from '@reflex/ledger'
import { Silence } from '@reflex/problems'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { fact } from './handover.ts'
import { InHand } from './in-hand.ts'
import { InRuns } from './in-runs.ts'
import { State } from './state.ts'
import { say, type Wording } from './wording.ts'

const HOUR = 3_600_000

/** How bad a problem is for whoever uses the project: docs/specs/004-interface-design/parts.md, "The harm". */
export type Harm = {
  readonly is: 'goes on' | 'now and then' | 'once' | 'stopped'
  readonly says: Wording
}

/** From one in so many on, whoever uses it meets it soon enough to call it broken (default). */
const MANY = 100

const lately = ({ hours }: ProblemInNews): number =>
  hours.came.reduce((sum, count) => sum + count, 0)

/** As in `2½ hours ago`. By the hour nothing shorter is known. */
const agoOf = ({ rate: { silentFor } }: ProblemInNews): string =>
  silentFor < HOUR ? 'within the last hour' : `${Clock.span(silentFor)} ago`

/** One in so many meets it. Where nobody knows of how many, it is not called broken, and else the worst. */
const eachOf = (problem: ProblemInNews): number => InRuns.of(problem)?.each ?? MANY + 1

const isOf = (problem: ProblemInNews): Harm['is'] => {
  if (problem.errors === 1) return 'once'
  if (State.stopped(problem) !== null) return 'stopped'
  return problem.rate.goesOn ? 'goes on' : 'now and then'
}

/**
 * What somebody could not do, as in `Somebody could not open a room`: by the word of whoever repaired
 * it, for that is the more exact one, or else of its makers. Theirs is of all that can go wrong at a
 * step, so it is not said of an error whose words say more. How many it hit is always counted.
 */
const whoCouldNot = ({ task, harm, sentence }: ProblemInNews): string | null => {
  if (task?.state === 'repaired' && task.noticed !== undefined) {
    return `Somebody ${task.noticed}, says ${InHand.shortName(task.agent)},`
  }
  return harm === null || sentence !== null ? null : `Somebody ${harm}`
}

const amongOf = (problem: ProblemInNews): string => {
  const met = InRuns.of(problem)
  return met === null || met.each === 1 ? '' : ` in ${met.among}`
}

export const Harm = {
  each: eachOf,

  /** What somebody could not do, and how often, or null where nobody said so. */
  felt: (problem: ProblemInNews): Wording | null => {
    const [who, met] = [whoCouldNot(problem), InRuns.of(problem)]
    if (who === null) return null
    if (problem.errors === 1) return say`${who} once${amongOf(problem)}.`
    return say`${who} ${met ? `in ${met.within}` : Count.of(problem.errors, 'time')}.`
  },

  /** One sentence for all pages: how often it came, how many meet it, and whether it goes on. */
  of: (problem: ProblemInNews): Harm => {
    const [is, met, today] = [isOf(problem), InRuns.of(problem), lately(problem)]
    if (is === 'once') {
      const who = whoCouldNot(problem) ?? 'It came'
      return { is, says: say`${who} once${amongOf(problem)}, ${agoOf(problem)}.` }
    }

    const felt = whoCouldNot(problem)
    const often = met === null ? '' : ` in ${met.within}`
    const begin = felt === null ? '' : `${often === '' ? felt.replace(/,$/, '') : felt}${often}: `
    const share = met === null || felt !== null ? '' : `, ${met.within}`
    if (is === 'goes on' && Silence.isBetweenBursts(problem.rate)) {
      const came = say`${fact('errors', Count.of(today, 'error'))} in 24 hours${share}`
      const quiet = Clock.span(problem.rate.pause)
      return { is, says: say`${begin}${came}. It was quiet for ${quiet} before, and came back.` }
    }
    if (is === 'goes on') {
      const more = say`${fact('errors', Count.of(today, 'error'))} in 24 hours${share}, and more come.`
      return { is, says: say`${begin}${more}` }
    }
    const many =
      today > 0
        ? say`${fact('errors', Count.of(today, 'error'))} in 24 hours`
        : say`${fact('errors', Count.of(problem.errors, 'error'))}`
    return { is, says: say`${begin}${many}${share}. The last one came ${agoOf(problem)}.` }
  },

  /**
   * Whether it goes on and hits so many that it is broken for them. Where nobody knows of how many, it
   * is only when nothing ran there at all.
   */
  isBroken: (problem: ProblemInNews, ran: number): boolean =>
    problem.rate.goesOn && (eachOf(problem) <= MANY || (InRuns.of(problem) === null && ran === 0)),

  /** What goes on first, and among those what most of them meet. */
  byWorst: (one: ProblemInNews, other: ProblemInNews): number =>
    Number(other.rate.goesOn) - Number(one.rate.goesOn) ||
    eachOf(one) - eachOf(other) ||
    lately(other) - lately(one),
} as const
