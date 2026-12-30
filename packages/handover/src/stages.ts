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
import { say, type Part, type Wording } from './wording.ts'

/** One part of the way from the go to the proof. */
export type Stage = {
  readonly name: string
  readonly is: 'done' | 'alive' | 'ahead' | 'failed'
  /** When it was over, or when it is to be expected. Null when nobody knows. */
  readonly at: string | null
  readonly says: Wording
  /** What was wrong, letter for letter as its agent said it. */
  readonly found?: string
  /** The address outside of Reflex at which somebody sees more of it, and what is there. */
  readonly leads?: { readonly says: string; readonly to: string }
  /** How much of a proof is there, from 0 to 1, where that can be known. */
  readonly share?: number
}

/** The way of a repair: docs/specs/004-interface-design/parts.md, "The way of a repair". */
export type Stages = {
  readonly name: string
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

const ahead = (name: string, says: Wording = say``, at: string | null = null): Stage => ({
  name,
  is: 'ahead',
  at,
  says,
})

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

/** The version with the repair, how many came out after it that hold it as well, and how much all of them ran. */
const holdingOf = ({ versions }: ProblemInNews, { version: name }: Repaired) => {
  const its = versions.find((one) => one.version.name === name)?.version
  const holding = its ? versions.filter((one) => Version.holds(one.version, its)) : []
  return {
    cameOut: its?.cameOut ?? null,
    later: Math.max(0, holding.length - 1),
    runs: holding.reduce((sum, { runs }) => sum + runs, 0),
  }
}

/** Since when the repair is out, as the table of versions has it. */
const outSince = (problem: ProblemInNews, task: Repaired): number =>
  holdingOf(problem, task).cameOut ?? task.at

/** Whether an agent found a version that held the repair before it began. */
const wasOut = (problem: ProblemInNews, history: readonly Happening[]): boolean => {
  const { task, measured } = problem
  const began = lastTaken(history)?.at
  return (
    !measured &&
    task?.state === 'repaired' &&
    began !== undefined &&
    outSince(problem, task) < began
  )
}

/** What was out before an agent began stands where it belongs, so that each time is after the one above it. */
const outAlready = (problem: ProblemInNews, history: readonly Happening[], clock: Clock) => {
  const { task } = problem
  if (task?.state !== 'repaired' || !wasOut(problem, history)) return { before: [], after: [] }

  const since = outSince(problem, task)
  const isBeforeAsked = since < (lastIn(history)('put')?.at ?? 0)
  const before = isBeforeAsked ? 'Before anybody asked' : 'Before an agent took it'
  const says = say`${before}. ${inVersions(problem, task)}`
  const out: Stage = { name: 'Out already', is: 'done', at: clock.moment(since), says }
  return isBeforeAsked ? { before: [out], after: [] } : { before: [], after: [out] }
}

const inVersions = (problem: ProblemInNews, task: Repaired): Wording => {
  const { later, cameOut } = holdingOf(problem, task)
  if (Version.isCommit(task.version)) {
    if (cameOut === null) return say`In a version that told nothing yet.`
    return later === 0
      ? say`In the last version.`
      : say`In ${Count.of(later + 1, 'version')} by now.`
  }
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

  const since = outSince(problem, task)
  const wrong = task.found === undefined ? {} : { found: task.found.trim() }
  if (wasOut(problem, history)) {
    const says = say`Its agent found that it was repaired already.`
    return [{ name: 'Repaired', is: 'done', at: clock.moment(task.at), says, ...wrong }]
  }
  if (problem.measured || since > task.at) {
    const taken = lastTaken(history)
    const after = taken ? `, ${Clock.span(task.at - taken.at)} after it took it` : ''
    return [
      {
        name: 'Repaired',
        is: 'done',
        at: clock.moment(task.at),
        says: say`Its agent said so${after}.`,
        ...wrong,
      },
      ...out.map((stage) => ({
        ...stage,
        is: 'done' as const,
        at: clock.moment(since),
        says: inVersions(problem, task),
      })),
    ]
  }
  const says = inVersions(problem, task)
  return [{ name: 'Repaired and out', is: 'done', at: clock.moment(since), says, ...wrong }]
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
    const says = say`Since ${clock.moment(standing.since)}.`
    const share = at === null ? {} : { share: (clock.now - standing.since) / (at - standing.since) }
    return { name: now, is: 'alive', at: null, says, ...share }
  }
  // What is proven is watched on, and an error of a version that has it would be told.
  const isProven = standing.state === 'proven'
  const ended = isProven ? clock.now : (lastIn(history)('fail')?.at ?? clock.now)
  const span = Clock.span(ended - outSince(problem, task))
  const { runs } = holdingOf(problem, task)
  const isCounted = runs > 0 && !problem.isOutsideRuns
  const says = say`For ${span} by now${isCounted ? `, in ${InRuns.many(runs, place)}` : ''}.`
  return {
    name,
    is: 'done',
    at: null,
    says: isProven ? says : say`For ${span}, until an error came.`,
  }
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
  if (standing.isUnforeseen) return ahead(name, say`Nobody can say when yet.`)
  return at === null
    ? ahead(name, say`It is watched for as long as it stays away.`)
    : ahead(name, say``, clock.toCome(at))
}

const askedIn = (history: readonly Happening[], clock: Clock): Stage => {
  const put = lastIn(history)('put')
  const at = put ? clock.moment(put.at) : null
  const says = put?.did.byItself ? Handover.byItself : Handover.byPerson
  return { name: 'Asked', is: 'done', at, says }
}

export const Stages = {
  /** Null where nobody is asked to repair it. */
  of: ({ problem, history }: ProblemWhole, clock: Clock): Stages | null => {
    const { sentence, standing, task } = problem
    if (!Problem.isMadeBy(sentence) || MeasuredWords.endedByItself(problem)) return null
    const isAsked = !['new', 'only counted', 'closed'].includes(standing.state)
    if (!isAsked || task === null) return null

    const tries = history.filter(({ did }) => did.does === 'fail').length
    const nth = standing.state === 'back' ? tries : tries + 1
    const already = outAlready(problem, history, clock)
    return {
      name: nth > 1 ? `Repair number ${nth}` : 'The repair',
      all: [
        ...already.before,
        askedIn(history, clock),
        ...already.after,
        takenIn(task, lastTaken(history), clock),
        ...repairOf(problem, task, history, clock),
        watchedIn(problem, history, clock),
        provenIn(problem, history, clock),
      ],
    }
  },
} as const
