import { EventsFound, type FoundHere } from '@reflex/ledger'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, Handover } from './handover.ts'
import { addressOf } from './happenings.ts'
import { MeasurementTold } from './measurement-told.ts'
import { Thing } from './thing.ts'
import { say, type Wording } from './wording.ts'

/** How many problems and how many events are shown, of all projects together. */
const MOST = 8

/** What a project has by the words that are left once its own name is taken out, or null when it did not answer. */
export type FoundIn = { readonly project: string; readonly found: FoundHere | null }

/** An event, a group, a timing or a measurement that was found, by what its makers call it, and where its page is. */
export type FoundEvent = {
  readonly project: string
  readonly at: string
  readonly name: string
  readonly says: Wording
}

/** What some words mean: docs/specs/004-interface-design/parts.md, "Find". */
export type FindPage = {
  /** What was asked for, as it was written. */
  readonly asked: string
  readonly says: Wording
  readonly projects: readonly { readonly project: string; readonly says: Wording }[]
  readonly problems: readonly Thing[]
  readonly events: readonly FoundEvent[]
  readonly measurements: readonly FoundEvent[]
  /** How much there is besides, or null when this is all. */
  readonly more: Wording | null
  /** One for each project that did not answer. */
  readonly silent: readonly Wording[]
}

type Told = { readonly project: string; readonly found: FoundHere }

const isTold = (one: FoundIn): one is Told => one.found !== null

/** An address is found like words are, so that `harbour/51` leads there as well. */
const wordsOf = (asked: string): readonly string[] =>
  asked
    .toLowerCase()
    .split(/[\s/]+/)
    .filter((word) => word !== '')

/** Of an account only its whole name counts, for a piece of it would find all that is in it. */
const isInName = (project: string) => (word: string) => {
  const [account, its] = project.split('/')
  return its === undefined ? project.includes(word) : its.includes(word) || account === word
}

const headline = (asked: string, all: number): Wording => {
  if (wordsOf(asked).length === 0) return say`Find a project, a problem or an event.`
  const its = `"${asked.trim()}"`
  return all === 0 ? say`Nothing found for ${its}.` : say`${Count.inDigits(all)} found for ${its}.`
}

const costOf = ({ rate }: FoundHere['problems']['first'][number]): number =>
  rate.errors / rate.during

const problemsIn = (told: readonly Told[], words: readonly string[], clock: Clock) =>
  told
    .flatMap(({ project, found }) => found.problems.first.map((problem) => ({ project, problem })))
    .toSorted((one, other) => {
      const isIt = ({ problem }: typeof one) => Number(words.includes(String(problem.number)))
      return isIt(other) - isIt(one) || costOf(other.problem) - costOf(one.problem)
    })
    .slice(0, MOST)
    .map((found) => {
      // It is only shown the way: what can be done about it is on its own page.
      const { choices: _, ...thing } = Thing.whole(found, clock)
      return thing
    })

const eventsIn = (told: readonly Told[]): readonly FoundEvent[] =>
  told
    .flatMap(({ project, found }) => found.events.first.map((one) => ({ project, ...one })))
    .toSorted((one, other) => other.count - one.count)
    .slice(0, MOST)
    .map(({ project, ...one }) => {
      const { name, count } = one
      const many = `${Count.of(count, 'time')} in the last ${EventsFound.days} days`
      if (one.is !== 'event') {
        return {
          project,
          at: `${project}/happened/${encodeURIComponent(name)}`,
          name,
          says: say`A ${one.is}: ${many}.`,
        }
      }
      const { event } = one
      const words = event.join(' ')
      return {
        project,
        at: `${project}/happened/${addressOf(event)}`,
        name: name === words ? name : capital(name),
        says: say`${name === words ? 'It happened' : `${words}:`} ${many}.`,
      }
    })

const measurementsIn = (told: readonly Told[]): readonly FoundEvent[] =>
  told
    .flatMap(({ project, found }) => found.measurements.first.map((one) => ({ project, one })))
    .slice(0, MOST)
    .map(({ project, one }) => {
      const { latest, path, unit } = one
      return {
        project,
        at: `${project}/measured/${path}`,
        name: MeasurementTold.nameOf(one),
        says:
          latest === null
            ? say`Measured, and none of its rounds counts yet.`
            : say`Measured: ${Amount.beside(latest.measured, latest.budget, unit)}, ${MeasurementTold.stands(one)}.`,
      }
    })

export const FindPage = {
  most: MOST,

  /** The words that something within a project has to have, when these are asked for. */
  within: (project: string, asked: string): readonly string[] => {
    const isIn = isInName(project)
    return wordsOf(asked).filter((word) => !isIn(word))
  },

  of: (asked: string, answers: readonly FoundIn[], clock: Clock): FindPage => {
    const words = wordsOf(asked)
    const told = answers.filter(isTold)
    // Without a word there is nothing to go by, but for which projects there are.
    const within = words.length === 0 ? [] : told

    const projects = told.filter(
      ({ project }) => words.length === 0 || words.some(isInName(project)),
    )
    const [problems, events, measurements] = [
      problemsIn(within, words, clock),
      eventsIn(within),
      measurementsIn(within),
    ]
    const all =
      projects.length +
      within.reduce(
        (sum, { found }) => sum + found.problems.all + found.events.all + found.measurements.all,
        0,
      )
    const more = all - projects.length - problems.length - events.length - measurements.length
    return {
      asked,
      says: headline(asked, all),
      projects: projects.map(({ project, found }) => ({
        project,
        says: Handover.lastCame(found.lastMessage, clock),
      })),
      problems,
      events,
      measurements,
      more: more === 0 ? null : say`${Count.inDigits(more)} more. Another word makes them fewer.`,
      silent: answers
        .filter((one) => !isTold(one))
        .map(({ project }) => Handover.didNotAnswer(project)),
    }
  },
} as const
