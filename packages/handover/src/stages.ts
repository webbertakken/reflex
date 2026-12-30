import type { Did, Happening, ProblemInNews, ProblemWhole } from '@reflex/ledger'
import { Problem, Proof, Version } from '@reflex/problems'
import { Task } from '@reflex/tasks'
import { capital } from './capital.ts'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Handover } from './handover.ts'
import { InHand } from './in-hand.ts'
import { InRuns } from './in-runs.ts'
import { MeasuredWords } from './measured-words.ts'
import { State } from './state.ts'
import { say, type Part, type Wording } from './wording.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** One part of the way from the go to the proof. */
export type Stage = {
  readonly name: string
  readonly is: 'done' | 'alive' | 'ahead' | 'failed'
  /** When it was over, or when it is to be expected. Null when nobody knows. */
  readonly at: string | null
  readonly says: Wording
  /** How much of a proof is there, from 0 to 1, where that can be known. */
  readonly share?: number
}

/** The way of a repair: docs/specs/004-interface-design/parts.md, "The way of a repair". */
export type Stages = {
  readonly name: string
  /** Whether somebody still has to ask for it. */
  readonly isOffered: boolean
  readonly all: readonly Stage[]
}

type Does<Name extends Did['does']> = Extract<Did, { does: Name }>

const version = (text: string): Part => ({ is: 'version', text })

const isPut = ({ did }: Happening): boolean => did.does === 'put'

/** The last time that this was done, since the repair was asked for the last time. */
const lastIn =
  (history: readonly Happening[]) =>
  <Name extends Did['does']>(does: Name): { at: number; did: Does<Name> } | undefined =>
    history
      .slice(Math.max(0, history.findLastIndex(isPut)))
      .findLast((one): one is { at: number; did: Does<Name> } => one.did.does === does)

/** How long nothing may come until a repair is proven, if it is used as it is now. */
const proofLasts = ({ errors, first }: ProblemInNews, now: number): number =>
  Proof.lastsNeeded({ errors, runs: 0, during: Math.max(now - first, HOUR) })

const ahead = (name: string, says: Wording = say``, at: string | null = null): Stage => ({
  name,
  is: 'ahead',
  at,
  says,
})

/** What a go brings about, for whoever thinks of giving it. */
const offered = (problem: ProblemInNews, clock: Clock): Stages => {
  const lasts = proofLasts(problem, clock.now)
  const proof = () => {
    if (problem.measured) return say`Enough rounds within the budget prove it.`
    return Number.isFinite(lasts)
      ? say`About ${Clock.span(lasts)} without an error prove it.`
      : say`It came only once, so no count can prove it. If it comes back, you are asked again.`
  }
  return {
    name: 'If an agent repairs it',
    isOffered: true,
    all: [
      ahead('Taken', say`The next agent that is free takes it. It asks you if it has to choose.`),
      ahead('Repaired', say`It says which version has the repair.`),
      ahead('Watched', say`Reflex counts on, and asks you again if it comes back.`),
      ahead('Proven', proof()),
    ],
  }
}

const takenIn = (task: Task, taken: ReturnType<typeof lastTaken>, clock: Clock): Stage => {
  const name = 'Taken'
  if (task.state !== 'waiting') {
    const says = taken ? say`${InHand.shortName(taken.did.agent)} took it.` : say``
    return { name, is: 'done', at: taken ? clock.moment(taken.at) : null, says }
  }
  const waited = Clock.span(clock.now - task.since)
  const says = task.givenBack
    ? say`${InHand.shortName(task.givenBack.agent)} gave it back ${clock.ago(task.since)}. The next agent that is free takes it.`
    : say`It has waited ${waited} for an agent that is free.`
  return { name: 'Waiting for an agent', is: 'alive', at: null, says }
}

const lastTaken = (history: readonly Happening[]) => lastIn(history)('take')

/** What an agent that has it does now, beside what the state of the problem says of it. */
const signOf = (task: Extract<Task, { state: 'in hand' }>, now: number): Wording => {
  if (InHand.isAsking(task)) return say`Its agent goes on once you answered.`
  return Task.isSilent(task, now)
    ? say`Another agent may take it now.`
    : say`Its last sign came ${Clock.span(now - task.lastSign)} ago.`
}

type Repaired = Extract<Task, { state: 'repaired' }>

/** The version with the repair, and how many came out after it that hold it as well. */
const holdingOf = ({ versions }: ProblemInNews, { version: name }: Repaired) => {
  const all = versions.map((one) => one.version)
  const its = all.find((one) => one.name === name)
  return {
    cameOut: its?.cameOut ?? null,
    later: its ? all.filter((one) => one !== its && Version.holds(one, its)).length : 0,
  }
}

/** Since when the repair is out, and never before its agent began: an older version may turn out to hold it. */
const outSince = (problem: ProblemInNews, task: Repaired, history: readonly Happening[]): number =>
  Math.max(holdingOf(problem, task).cameOut ?? task.at, lastTaken(history)?.at ?? 0)

const inVersions = (problem: ProblemInNews, task: Repaired): Wording => {
  const { later } = holdingOf(problem, task)
  const its = version(task.version)
  if (later === 0) return say`In ${its}.`
  return say`In ${its} and the ${later === 1 ? 'version' : Count.of(later, 'version')} after it.`
}

/**
 * What an agent makes of it, and when that comes out. Many an agent says so only once its version
 * is out: then both are one stage, so that no time stands above an earlier one.
 */
const repairOf = (
  problem: ProblemInNews,
  task: Task,
  history: readonly Happening[],
  clock: Clock,
): readonly Stage[] => {
  const out = problem.measured ? [] : [ahead('Out')]
  if (task.state === 'in hand') {
    return [{ name: 'In repair', is: 'alive', at: null, says: signOf(task, clock.now) }, ...out]
  }
  if (task.state !== 'repaired') return [ahead('Repaired'), ...out]

  const since = outSince(problem, task, history)
  if (problem.measured || since > task.at) {
    const taken = lastTaken(history)
    const after = taken ? `, ${Clock.span(task.at - taken.at)} after it took it` : ''
    return [
      {
        name: 'Repaired',
        is: 'done',
        at: clock.moment(task.at),
        says: say`Its agent said so${after}.`,
      },
      ...out.map((stage) => ({
        ...stage,
        is: 'done' as const,
        at: clock.moment(since),
        says: inVersions(problem, task),
      })),
    ]
  }
  const later = task.at - since < MINUTE ? 'at once' : `${Clock.span(task.at - since)} later`
  const says = say`${inVersions(problem, task)} Its agent said so ${later}.`
  return [{ name: 'Repaired and out', is: 'done', at: clock.moment(since), says }]
}

const watchedIn = (problem: ProblemInNews, history: readonly Happening[], clock: Clock): Stage => {
  const { standing, task, place, measured } = problem
  const [name, now] = ['Watched', 'Being watched']
  if (task?.state !== 'repaired') return ahead(name)
  if (measured && (standing.state === 'repaired' || standing.state === 'being proven')) {
    const says = MeasuredWords.repair(task.version, problem)
    const share = standing.state === 'being proven' ? standing.runs / standing.needed : 0
    return { name: now, is: 'alive', at: null, says, share: Math.min(1, share) }
  }
  if (standing.state === 'repaired') {
    const says = say`${capital(InRuns.none(place))}, so nothing is known yet.`
    return { name: now, is: 'alive', at: null, says }
  }
  if (standing.state === 'being proven') {
    const at = Proof.provenAt(standing, clock.now)
    const says = say`Since ${clock.moment(standing.since)}, in ${InRuns.many(standing.runs, place)}.`
    const share = at === null ? {} : { share: (clock.now - standing.since) / (at - standing.since) }
    return { name: now, is: 'alive', at: null, says, ...share }
  }
  const lastOf = lastIn(history)
  const ended = (lastOf('prove') ?? lastOf('fail'))?.at ?? clock.now
  const span = Clock.span(ended - outSince(problem, task, history))
  return { name, is: 'done', at: null, says: say`For ${span}.` }
}

const provenIn = (problem: ProblemInNews, history: readonly Happening[], clock: Clock): Stage => {
  const { standing, task, measured, first } = problem
  const name = 'Proven'
  if (task?.state !== 'repaired') return ahead(name)
  const when = (at: number | undefined) => (at === undefined ? null : clock.moment(at))
  const lastOf = lastIn(history)
  if (standing.state === 'proven') {
    const { cameOut } = holdingOf(problem, task)
    const says =
      cameOut === null
        ? say`Nobody has to look at it any more.`
        : say`Its repair came out ${Clock.span(Math.max(0, cameOut - first))} after the first error.`
    return { name, is: 'done', at: when(lastOf('prove')?.at), says }
  }
  if (standing.state === 'back') {
    const says = say`You decide whether another agent tries.`
    return { name: 'Came back', is: 'failed', at: when(lastOf('fail')?.at), says }
  }
  if (standing.state !== 'being proven' || measured) return ahead(name)
  const at = Proof.provenAt(standing, clock.now)
  return at === null
    ? ahead(name, say`It is watched for as long as it stays away.`)
    : ahead(name, say`If no error comes.`, clock.toCome(at))
}

const askedIn = (history: readonly Happening[], clock: Clock): Stage => {
  const put = lastIn(history)('put')
  const at = put ? clock.moment(put.at) : null
  const says = put?.did.byItself ? Handover.byItself : say`Somebody let an agent repair it.`
  return { name: 'Asked', is: 'done', at, says }
}

export const Stages = {
  /** Null where nobody is asked to repair it, or where it stopped or was closed. */
  of: ({ problem, history }: ProblemWhole, clock: Clock): Stages | null => {
    const { sentence, standing, task } = problem
    if (!Problem.isMadeBy(sentence) || MeasuredWords.endedByItself(problem)) return null
    if (standing.state === 'closed') return null
    if (standing.state === 'new' && State.stopped(problem)) return null
    const isAsked = standing.state !== 'new' && standing.state !== 'only counted'
    if (!isAsked || task === null) return offered(problem, clock)

    const tries = history.filter(({ did }) => did.does === 'fail').length
    const nth = standing.state === 'back' ? tries : tries + 1
    return {
      name: nth > 1 ? `Repair number ${nth}` : 'The repair',
      isOffered: false,
      all: [
        askedIn(history, clock),
        takenIn(task, lastTaken(history), clock),
        ...repairOf(problem, task, history, clock),
        watchedIn(problem, history, clock),
        provenIn(problem, history, clock),
      ],
    }
  },
} as const
