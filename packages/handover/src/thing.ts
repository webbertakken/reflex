import {
  FactAt,
  type Asking,
  type MeasurementAsking,
  type News,
  type ProblemInNews,
  type ReportWhole,
  type WhyInNews,
} from '@reflex/ledger'
import { Problem, Proof, type Standing } from '@reflex/problems'
import { Task } from '@reflex/tasks'
import { Bursts } from './bursts.ts'
import { Chart } from './chart.ts'
import { Choice } from './choice.ts'
import { Clock } from './clock.ts'
import { Go } from './go.ts'
import { Handover, type RepairStanding } from './handover.ts'
import type { Harm } from './harm.ts'
import { InHand, type Said } from './in-hand.ts'
import { MeasuredAsk } from './measured-ask.ts'
import { MeasuredWords } from './measured-words.ts'
import { MeasurementTold } from './measurement-told.ts'
import { Pressing } from './pressing.ts'
import { ProblemName } from './problem-name.ts'
import { ReportText } from './report-text.ts'
import { ReportTold, type ReportShown } from './report-told.ts'
import { RoundsLine } from './rounds-line.ts'
import { State } from './state.ts'
import { Why } from './why.ts'
import { say, type Wording } from './wording.ts'

/** How a thing is known, or what it asks, in the word that stands before it. */
export type Mark =
  | 'needs a person'
  | 'failed'
  | 'proven'
  | `proof ${number} of 3`
  | 'said'
  | 'in hand'
  | 'waiting'
  | 'only counted'
  | 'closed'

/** How far the work on a problem is, for who only looks. */
export type Progress =
  | { readonly is: 'working' | 'silent' | 'waiting' | 'held' | 'closed' }
  /** How much of its proof is there, of one, or null while nobody can tell. */
  | { readonly is: 'watched'; readonly share: number | null }

const progressOf = ({ standing, task }: ProblemInNews, clock: Clock): Progress => {
  if (standing.state === 'proven') return { is: 'held' }
  if (standing.state === 'closed') return { is: 'closed' }
  if (task?.state === 'in hand')
    return { is: Task.isSilent(task, clock.now) ? 'silent' : 'working' }
  if (task?.state !== 'repaired') return { is: 'waiting' }
  const isToTell = standing.state === 'being proven' && Number.isFinite(standing.needed)
  return { is: 'watched', share: isToTell ? Math.min(1, standing.runs / standing.needed) : null }
}

const wentBy = ({ wentByItself, standing }: ProblemInNews, stands: Wording): Wording =>
  wentByItself && standing.state !== 'closed' ? say`${stands} ${Handover.byItself}` : stands

/** The same in one sentence. What there is besides stands on the page of the problem. */
const farOf = (problem: ProblemInNews, clock: Clock): Wording => {
  const { standing, task, first, measured } = problem
  if (standing.state === 'closed') return closedAs(problem)
  if (measured || task?.state !== 'repaired') return standsOf(problem, clock)
  if (standing.state === 'proven')
    return say`Repaired within ${Clock.span(Math.max(0, task.at - first))}, and it held.`
  if (standing.state !== 'being proven') return standsOf(problem, clock)
  const at = Proof.provenAt(standing, clock.now)
  return at === null
    ? say`It holds so far, and came too seldom to ${standing.isUnforeseen ? 'say when it is proven' : 'prove it'}.`
    : say`Proven ${clock.toCome(at)}, if no error comes.`
}

/** A problem on the page, a kind of repair that asks for trust, or a why. What is not there is not told. */
export type Thing = {
  readonly project: string
  /** Of what goes on without a person. */
  readonly progress?: Progress
  /** What people and agents call a problem by. A kind of repair has none. */
  readonly number?: number
  /** Where somebody asked why, as in `51/errors`, or a report, as in `reports/12`. */
  readonly fact?: string
  /** What somebody reported, for whoever shows it in their own words. */
  readonly report?: ReportShown
  readonly mark: Mark
  /** Whether what it asks is needed now, as `Pressing` tells. Only then its first button is bright. */
  readonly presses?: boolean
  readonly says: Wording
  /** On which pages of a site its errors came, as in `News` and `News and 2 other pages`. */
  readonly on?: string
  /** How many people wrote about it, as in `2 people wrote about it.` */
  readonly wrote?: string
  /** How bad it is for whoever uses the project. */
  readonly harm?: {
    readonly is: Harm['is'] | 'over budget'
    readonly says: Wording
    /** Null of what is measured, whose name says it. */
    readonly brief: Wording | null
  }
  /** What somebody asked after. */
  readonly about?: Wording
  /** Where its repair stands, or the finding out. */
  readonly stands?: Wording
  /** Who has its task. */
  readonly agent?: string
  /** The known words of its errors, unless it says those already. */
  readonly words?: string
  readonly kind?: string
  readonly counted?: Wording
  readonly said?: Said
  /** Its errors by the hour. */
  readonly chart?: Chart
  /** The last rounds of the measurement that is furthest over its budget, where rounds told it. */
  readonly line?: RoundsLine
  /** How many repairs of its kind held. */
  readonly held?: number
  readonly withoutYou?: Wording
  readonly choices?: readonly Choice[]
}

/** All that a problem is, of which it is always told what was counted. */
export type WholeThing = Thing & Required<Pick<Thing, 'counted'>>

/** A thing that asks something of a person, with what happens until they answer. */
export type AskingThing = Thing & Required<Pick<Thing, 'withoutYou' | 'choices'>>

/** A problem, as its project tells of it. */
export type Found = { readonly project: string; readonly problem: ProblemInNews }

export type FoundWhy = {
  readonly project: string
  readonly users: News['users']
  readonly why: WhyInNews
}

const markOf = (standing: Standing): Mark => {
  if (standing.state === 'being proven') return `proof ${standing.thirds} of 3`
  if (standing.state === 'repaired') return 'said'
  const { state } = standing
  return state === 'proven' || state === 'in hand' || state === 'closed' ? state : 'waiting'
}

/** Why it is over, by the word of a person or by what Reflex counted. */
const closedAs = (problem: ProblemInNews): Wording => {
  const { byItself } = problem.closing ?? { byItself: null }
  return byItself === null ? Handover.closed : Handover.closedByItself(byItself, problem)
}

const problemIn = ({ project, problem }: Found, clock: Clock) => {
  const { number, sentence, wrote = 0 } = problem
  const furthest = problem.measured?.furthest
  const chart = Chart.of(problem, clock)
  return {
    project,
    number,
    says: Handover.heading(problem),
    ...(sentence !== null && !problem.measured && ProblemName.isInOtherWords(sentence)
      ? { words: sentence.words }
      : {}),
    ...(chart === null ? {} : { chart }),
    ...(wrote === 0
      ? {}
      : { wrote: `${wrote === 1 ? 'Somebody' : `${wrote} people`} wrote about it.` }),
    ...(furthest ? { line: RoundsLine.of(furthest, furthest.lately, clock) } : {}),
  }
}

const countedOf = (problem: ProblemInNews, clock: Clock): Wording => {
  const { errors, first, measured, hours } = problem
  const lately = hours.came.reduce((sum, count) => sum + count, 0)
  return measured
    ? MeasuredWords.counted(measured, clock)
    : Handover.counted({ errors, repositories: null, first, lately }, clock)
}

/** Of errors that come many at a time nobody can say how many were to be expected, but how long none came. */
const quietAfter = (name: string, problem: ProblemInNews, now: number): { quietFor?: number } => {
  const its = problem.versions.find(({ version }) => version.name === name)?.version
  const quietFor = now - (its?.cameOut ?? now)
  const pause = Bursts.pause(problem)
  return pause !== null && quietFor > pause ? { quietFor } : {}
}

const repairIn = (version: string, problem: ProblemInNews, now: number): RepairStanding => {
  const { standing, place } = problem
  if (standing.state === 'being proven') {
    const { state, runs, since, isUnforeseen = false } = standing
    const provenAt = Proof.provenAt(standing, now)
    const outside = problem.isOutsideRuns ? { outsideRunsSince: since } : {}
    return { version, state, place, runs, isUnforeseen, provenAt, ...outside }
  }
  if (standing.state === 'proven')
    return { version, ...standing, ...quietAfter(version, problem, now) }
  return standing.state === 'back'
    ? { version, ...standing }
    : { version, place, state: 'repaired' }
}

const standsOf = (problem: ProblemInNews, clock: Clock): Wording => {
  const { task, measured } = problem
  if (task?.state !== 'repaired') return Handover.inHand(task, clock)
  return measured
    ? MeasuredWords.repair(task.version, problem)
    : Handover.repair(repairIn(task.version, problem, clock.now), clock)
}

const reportIn = (project: string, report: ReportWhole, clock: Clock) => {
  const { title, details } = report
  const words = details?.trim() || null
  return {
    project,
    fact: ReportTold.within(report),
    says: ReportText.heading(report),
    report: {
      title,
      from: ReportTold.from(report, clock),
      words: words && InHand.shortened(words),
      picture: ReportTold.picture(project, report),
    },
  }
}

/** What can be done about a problem that waits for a go, and what happens when nobody does. */
const askedOf = (
  problem: ProblemInNews,
  now: number,
): Required<Pick<Thing, 'withoutYou' | 'choices'>> => {
  const { measured, rate, errors } = problem
  const stop = State.stopped(problem)
  if (stop) {
    const choices = [Choice.close, Choice.repair, Choice.onlyCount, Choice.later]
    return { withoutYou: Handover.stopped(stop, problem, now), choices }
  }
  // An error that comes again asks again, so a single one can be closed at once.
  if (errors === 1 && !measured) {
    const choices = [Choice.close, Choice.repair, Choice.onlyCount, Choice.later]
    return { withoutYou: Handover.once, choices }
  }
  const isOver = measured?.isOpen === true
  return {
    withoutYou: isOver
      ? MeasuredWords.leftAlone(measured)
      : Handover.withoutYou({ waitsFor: 'a go', ...rate }),
    choices: [Choice.repair, isOver ? Choice.onlyCountOver : Choice.onlyCount, Choice.later],
  }
}

export const Thing = {
  /** Asks whether a problem is to be repaired, or what its agent wants to know. */
  toDecide: (found: Found, clock: Clock): AskingThing => {
    const { task } = found.problem
    const asking = task && InHand.asking(task, clock)
    const thing = {
      ...problemIn(found, clock),
      mark: 'needs a person',
      presses: Pressing.problem(found.problem),
      counted: countedOf(found.problem, clock),
    } as const
    if (!asking) {
      return { ...thing, ...askedOf(found.problem, clock.now) }
    }

    return {
      ...thing,
      said: InHand.short(asking.said),
      withoutYou: Handover.withoutYou({ waitsFor: 'an answer' }),
      choices: [...asking.choices, Choice.later],
    }
  },

  /** Tells what somebody asked at a fact, and what came of it. */
  ofWhy: ({ project, users, why }: FoundWhy, clock: Clock): Thing => {
    const { fact, task } = why
    const [about, stands] = [Why.about(why, clock), Why.stands(why, clock)]
    const thing = {
      project,
      ...('problem' in fact ? { number: fact.problem } : {}),
      fact: FactAt.address(fact),
      says: Why.asks(why, users, clock),
      ...(about === null ? {} : { about }),
    }

    const asking = InHand.asking(task, clock)
    if (asking !== null) {
      return {
        ...thing,
        mark: 'needs a person',
        presses: true,
        said: InHand.short(asking.said),
        withoutYou: Handover.withoutYou({ waitsFor: 'an answer' }),
        choices: [...asking.choices, Choice.later],
      }
    }

    const [said, back] = [InHand.said(task, clock), InHand.toTakeBack(task, clock.now)]
    return {
      ...thing,
      mark:
        task.state === 'answered' || task.state === 'repaired'
          ? 'said'
          : task.state === 'waiting'
            ? 'waiting'
            : 'in hand',
      ...(stands === null ? {} : { stands }),
      ...(said === null ? {} : { said: InHand.short(said) }),
      ...(back === null ? {} : { choices: [back] }),
    }
  },

  /** Asks what becomes of what somebody reported, or what its agent wants to know. */
  ofReport: (project: string, report: ReportWhole, clock: Clock): AskingThing => {
    const { task, stands } = report
    const asking = task && InHand.asking(task, clock)
    const thing = {
      ...reportIn(project, report, clock),
      about: say`${ReportTold.from(report, clock)}.`,
      mark: 'needs a person',
      presses: true,
    } as const
    if (asking) {
      return {
        ...thing,
        said: InHand.short(asking.said),
        withoutYou: Handover.withoutYou({ waitsFor: 'an answer' }),
        choices: [...asking.choices, Choice.later],
      }
    }

    const [stars, said] = [ReportTold.stars(report), ReportTold.saidOfAnswer(report, clock)]
    return {
      ...thing,
      ...(stands === 'back' && stars !== null ? { stands: stars } : {}),
      ...(stands === 'back' && said !== null ? { said: InHand.short(said) } : {}),
      withoutYou: ReportTold.withoutYou(report),
      choices: [...ReportTold.choices(project, report), Choice.later],
    }
  },

  /** Tells who sees to a report that is on the queue. */
  reportAtWork: (project: string, report: ReportWhole, clock: Clock): Thing => {
    const { task } = report
    const [said, back] = [
      task && InHand.said(task, clock),
      task && InHand.toTakeBack(task, clock.now),
    ]
    const isSilent = task?.state === 'in hand' && Task.isSilent(task, clock.now)
    return {
      ...reportIn(project, report, clock),
      mark: task?.state === 'in hand' ? 'in hand' : 'waiting',
      progress: { is: task?.state !== 'in hand' ? 'waiting' : isSilent ? 'silent' : 'working' },
      stands: Handover.inHand(task, clock),
      ...(said === null ? {} : { said: InHand.short(said) }),
      ...(back === null ? {} : { choices: [back] }),
    }
  },

  /** Asks what becomes of a budget that is too close to tell. */
  tooClose: (project: string, one: MeasurementAsking, clock: Clock): AskingThing => ({
    project,
    fact: FactAt.address({ measurement: one.path, name: 'measured' }),
    mark: 'needs a person',
    presses: false,
    says: say`${MeasurementTold.nameOf(one)} is too close to its budget to tell.`,
    counted: MeasurementTold.tooClose(one.standing, one.unit),
    line: RoundsLine.of(one, one.lately, clock),
    withoutYou: say`Nobody can tell whether it got worse.`,
    choices: MeasuredAsk.choices(one),
  }),

  /** Asks whether the next repair of a kind may go without a person. */
  ofTrust: (project: string, { kind, held }: Asking): AskingThing => ({
    project,
    mark: 'needs a person',
    presses: false,
    says: Handover.trust(held),
    kind,
    held,
    withoutYou: Handover.withoutYou({ waitsFor: 'trust' }),
    choices: [...Choice.trust(kind), Choice.later],
  }),

  /** Tells of a repair that did not hold. */
  toCheck: (found: Found, clock: Clock): AskingThing => ({
    ...problemIn(found, clock),
    mark: 'failed',
    presses: Pressing.problem(found.problem),
    stands: standsOf(found.problem, clock),
    ...askedOf(found.problem, clock.now),
  }),

  /** Tells of what goes on, or went well, without anybody. */
  toLookAt: (found: Found, clock: Clock): Thing => {
    const { words: _, chart: __, ...rest } = problemIn(found, clock)
    const stands = farOf(found.problem, clock)
    const { task, standing } = found.problem
    const [back, said] = [
      standing.state === 'closed' ? Choice.reopen : task && InHand.toTakeBack(task, clock.now),
      task && InHand.said(task, clock),
    ]
    return {
      ...rest,
      ...(said === null ? {} : { said: InHand.short(said) }),
      mark: markOf(found.problem.standing),
      progress: progressOf(found.problem, clock),
      ...(back === null ? {} : { choices: [back] }),
      stands: wentBy(found.problem, stands),
    }
  },

  /** Tells what came of an error that nobody is asked to repair. */
  onlyCounted: (found: Found, clock: Clock): Thing => {
    const { words: _, ...rest } = problemIn(found, clock)
    const isMade = Problem.isMadeBy(found.problem.sentence)
    const why = isMade ? Handover.onlyCounted : Handover.madeByItsUser
    return { ...rest, mark: 'only counted', stands: say`${countedOf(found.problem, clock)} ${why}` }
  },

  /** All that a problem is and asks, wherever it stands, with what a go brings about there. */
  whole: (found: Found, clock: Clock): WholeThing => {
    const { choices, ...thing } = Thing.standing(found, clock)
    if (choices === undefined) return thing

    const brings = Go.brings(found.problem, clock.now)
    const told = choices.map((one) => (one === Choice.repair ? { ...one, brings } : one))
    return { ...thing, choices: told }
  },

  /** The same with its choices as they are everywhere. */
  standing: (found: Found, clock: Clock): WholeThing => {
    const { standing, sentence, task, rate } = found.problem
    const thing = {
      ...problemIn(found, clock),
      counted: countedOf(found.problem, clock),
    }
    if (!Problem.isMadeBy(sentence)) {
      return { ...thing, mark: 'only counted', stands: Handover.ofItsUser }
    }
    if (standing.state === 'only counted') {
      return {
        ...thing,
        mark: 'only counted',
        stands: Handover.onlyCounted,
        withoutYou: Handover.withoutYou({ waitsFor: 'nothing', ...rate }),
        choices: [Choice.repair, Choice.askAgain],
      }
    }
    if (standing.state === 'closed') {
      return {
        ...thing,
        mark: 'closed',
        stands: closedAs(found.problem),
        choices: [Choice.reopen, Choice.repair],
      }
    }
    if (standing.state === 'back') return { ...Thing.toCheck(found, clock), ...thing }
    if (MeasuredWords.endedByItself(found.problem)) {
      return { ...thing, mark: 'proven', stands: say`Nobody has to repair it any more.` }
    }
    if (standing.state === 'new') {
      return { ...Thing.toDecide(found, clock), ...thing, stands: Handover.needsYou }
    }
    if (task && Task.isAsking(task)) {
      return { ...Thing.toDecide(found, clock), ...thing, stands: Handover.inHand(task, clock) }
    }
    return {
      ...thing,
      ...Thing.toLookAt(found, clock),
      stands: wentBy(found.problem, standsOf(found.problem, clock)),
    }
  },
} as const
