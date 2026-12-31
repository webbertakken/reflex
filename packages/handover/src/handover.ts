import type {
  AboutEvent,
  AboutFault,
  AboutProblem,
  Heard,
  ProblemInNews,
  RanWithout,
} from '@reflex/ledger'
import { Silence, Version, type Came, type Stop } from '@reflex/problems'
import { Task } from '@reflex/tasks'
import { capital } from './capital.ts'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import type { FactName } from './fact.ts'
import { FirstMessage } from './first-message.ts'
import { InRuns } from './in-runs.ts'
import { Often } from './often.ts'
import type { HowMany, PartName } from './parts.ts'
import { ProblemName } from './problem-name.ts'
import { say, type Part, type Wording } from './wording.ts'

export { capital }

const HOUR = 3_600_000
const DAY = 24 * HOUR
const YEAR = 365 * DAY

/** Without a message for so long, the page says so: silence may be a fault as well. */
const SILENCE = HOUR

/** What the things of a part do that it has no room for. */
const MORE = {
  Decide: { one: 'needs you', many: 'need you' },
  'Can wait': { one: 'can wait', many: 'can wait' },
  // How each of them stands says its own page, and here only that there are more.
  Look: { one: '', many: '' },
  'Only counted': { one: 'is only counted', many: 'are only counted' },
} as const satisfies { readonly [name in PartName]: object }

/** What went on since a person last looked. */
export type Meanwhile = {
  /** Whether there are projects, and none of them answered. */
  readonly isSilent: boolean
  /** When the last message of any project came, or null when there never was one. */
  readonly lastMessage: number | null
  /** How many things stand under Decide. */
  readonly needYou: number
  /** How many need a person as well, and lose nothing by waiting. */
  readonly canWait: number
  /** How the projects are. */
  readonly health: Wording
  readonly came: number
  /** How many repairs of each project did. */
  readonly proven: readonly HowMany[]
  readonly failed: readonly HowMany[]
  /** How many things an agent has now. */
  readonly working: number
}

/** What was counted of a problem. */
export type CountedProblem = {
  readonly errors: number
  /** Worked out from shared numbers, or null where no repositories are counted. */
  readonly repositories: number | null
  readonly first: number
  /** How many of them came in the last 24 hours. */
  readonly lately: number
}

export type WaitsFor =
  | ({
      readonly waitsFor: 'a go' | 'nothing'
    } & Came)
  | { readonly waitsFor: 'an answer' }
  | { readonly waitsFor: 'trust' }

/** Where a repair stands: what `Problem.standing` tells, and what only the page needs to know. */
export type RepairStanding = { readonly version: string } & (
  | { readonly state: 'repaired'; readonly place: ProblemInNews['place'] }
  | {
      readonly state: 'being proven'
      readonly place: ProblemInNews['place']
      readonly runs: number
      /** Since when, where its errors come in no run, so that its runs say nothing. */
      readonly outsideRunsSince?: number
      /** When it is proven if things go on like this, or null when nobody can say. */
      readonly provenAt: number | null
      /** Whether it came too seldom to say when, and not only once. */
      readonly isUnforeseen?: boolean
    }
  | {
      readonly state: 'proven'
      readonly expected: number
      /** For how long none came after it, where that says more than how many were expected. */
      readonly quietFor?: number
    }
  | { readonly state: 'back'; readonly expected: number; readonly came: number }
)

export const fact = (name: FactName, text: string): Part => ({ is: 'fact', text, fact: name })

const you = (text: string): Part => ({ is: 'you', text })

/** What must be copied to the letter: a version, or a file. */
const version = (text: string): Part => ({ is: 'version', text })

/** A project at the beginning of a sentence. One with its account is an address, and stays as it is. */
const atStart = (project: string): string => (project.includes('/') ? project : capital(project))

/** What is worked out can round to nothing, where something is known to be there. */
const atLeastOne = (estimated: number): number => Math.max(1, Math.round(estimated))

/** As in `a, b, and c`. */
export const listed = (sentences: readonly Wording[]): Wording =>
  sentences.reduce((list, next, index) =>
    index === sentences.length - 1 ? say`${list}, and ${next}` : say`${list}, ${next}`,
  )

/** As in ` at harbour and tram`. Of more than two only their number says anything. */
const atWhich = (repairs: readonly HowMany[]): Wording => {
  const [one, other, third] = repairs.map(({ project }) => say`${{ is: 'name', text: project }}`)
  if (one === undefined || third !== undefined) return say``
  return other === undefined ? say` at ${one}` : say` at ${one} and ${other}`
}

const together = (all: readonly HowMany[]) => {
  const there = all.filter(({ count }) => count > 0)
  return { count: there.reduce((sum, { count }) => sum + count, 0), at: atWhich(there) }
}

const repairsOf = (count: number): string => Count.ofInWords(count, 'repair')

/** What went on meanwhile, as news: what was mended for good, what came back, and what is new. */
const newsOf = ({ came, proven, failed, working }: Meanwhile): Wording => {
  const [held, back] = [together(proven), together(failed)]
  const mended =
    held.count > 0 && say`${fact('proven', capital(repairsOf(held.count)))} held${held.at}`
  const broken = fact('failed', mended ? Count.inWords(back.count) : capital(repairsOf(back.count)))
  const sentences = [
    mended && (back.count > 0 ? say`${mended}, and ${broken}${back.at} did not.` : say`${mended}.`),
    !mended && back.count > 0 && say`${broken}${back.at} did not hold.`,
    // Those that came stand on the page, and their number says nothing of how many are still open.
    came === 0 && say`No new problem came.`,
    working === 0
      ? say`No agent works now.`
      : say`Agents work on ${Count.ofInWords(working, 'thing')} now.`,
  ].filter((one) => one !== false)
  return sentences.reduce((all, one) => say`${all} ${one}`)
}

const needsOf = (needYou: number): Wording => {
  const things = you(capital(Count.ofInWords(needYou, 'thing')))
  return say`${things} ${needYou === 1 ? 'needs' : 'need'} you`
}

const lastCame = (heard: Heard, clock: Clock): Wording =>
  heard.lastMessage === null
    ? FirstMessage.checked(heard, clock)
    : say`The last message came ${clock.ago(heard.lastMessage)}.`

const moreOf = (part: PartName, count: number): string =>
  `${Count.inDigits(count)} more ${count === 1 ? MORE[part].one : MORE[part].many}`.trim()

const headline = ({ needYou, canWait, health }: Meanwhile, silence: number): Wording => {
  const quiet = silence >= SILENCE ? Clock.whole(silence) : null
  const stands = quiet
    ? say`No message came for ${Count.ofInWords(quiet.count, quiet.unit)}.`
    : health
  return say`${stands} ${needYou === 0 ? `Nothing needs you${canWait === 0 ? '' : ' now'}` : needsOf(needYou)}.`
}

const beingProven = (
  {
    place,
    runs,
    provenAt,
    isUnforeseen,
    outsideRunsSince,
  }: Extract<RepairStanding, { state: 'being proven' }>,
  clock: Clock,
): Wording => {
  const amid =
    outsideRunsSince === undefined
      ? say`${fact('runs', InRuns.many(runs, place))}`
      : say`${Clock.span(clock.now - outsideRunsSince)}`
  const none = say`The repair holds so far: no error came in ${amid}.`

  if (isUnforeseen === true) {
    return say`${none} It came too seldom before to say when it is proven.`
  }
  if (provenAt === null) {
    return say`${none} It came only once before, so no count can prove it. If it comes back, you are asked again.`
  }
  return provenAt - clock.now > YEAR
    ? say`${none} As things go now, it is proven in more than a year.`
    : say`${none} It is proven ${clock.toCome(provenAt)}, if none comes.`
}

const didNotHold = (its: Wording, came: number, expected: number): Wording => {
  const errors = fact('after-repair', Count.of(came, 'error'))
  const failed = say`The repair${its} did not hold: ${errors} came after it`
  if (expected === 0) return say`${failed}, sooner than expected without it.`

  const asMany = fact('expected', Count.inDigits(expected))
  return say`${failed}, where ${asMany} ${expected === 1 ? 'was' : 'were'} expected without it.`
}

/**
 * The sentences of the first page. Reflex makes them from counts by these rules alone, so they are
 * never eloquent, and never wrong about themselves: docs/specs/004-interface-design/agent-native.md.
 */
export const Handover = {
  /** The first sentence, which says how many things need this person, and the line under it. */
  opening: (
    meanwhile: Meanwhile,
    clock: Clock,
  ): { readonly headline: Wording; readonly below: Wording } => {
    const { lastMessage, needYou, canWait, isSilent } = meanwhile
    if (isSilent) {
      return {
        headline: say`No project answers.`,
        below: say`Nothing is known here until one does.`,
      }
    }
    // What is measured can need somebody before anybody tells anything else.
    if (lastMessage === null && needYou + canWait === 0) {
      return {
        headline: say`No message came yet.`,
        below: say`The first one is counted here as soon as it comes.`,
      }
    }

    const silence = clock.now - (lastMessage ?? clock.now)
    const wentOn = newsOf(meanwhile)
    return {
      headline: headline(meanwhile, silence),
      below:
        needYou === 0 && silence < SILENCE
          ? say`${wentOn} ${lastCame({ lastMessage }, clock)}`
          : needYou > 0 && canWait > 0
            ? say`${wentOn} ${{ is: 'can wait', text: `${capital(Count.inWords(canWait))} more` }} can wait.`
            : wentOn,
    }
  },

  /** What a why is about: a problem by its heading, or a fault by its words. */
  about: (about: AboutProblem | AboutFault | AboutEvent): Wording => {
    if ('named' in about) return say`${capital(about.named)}`
    return 'words' in about ? [{ is: 'version', text: about.words }] : Handover.heading(about)
  },

  /** What a problem is called, everywhere. */
  heading: ProblemName.of,

  /**
   * How often it came, where and since when, and how many of those came in the 24 hours that its chart
   * shows, unless those are all of them.
   */
  counted: ({ errors, repositories, first, lately }: CountedProblem, clock: Clock): Wording => {
    const many = fact('errors', Count.of(errors, 'error'))
    const where =
      repositories === null
        ? say``
        : say` in ${fact('repositories', `about ${Count.of(atLeastOne(repositories), 'repository')}`)}`

    const some = lately === 0 ? 'none' : Count.inDigits(lately)
    const ofDay = errors === 1 || lately === errors ? '' : `, ${some} of them in the last 24 hours`
    return say`${many}${where} since ${clock.moment(first)}${ofDay}.`
  },

  /** What happens when this person does nothing, which stands above the buttons. */
  withoutYou: (thing: WaitsFor): Wording => {
    if (thing.waitsFor === 'an answer') return say`The agent stands still.`
    if (thing.waitsFor === 'trust') return say`The next one waits for you.`

    const { errors, during, silentFor, waitsFor } = thing
    const isCounted = waitsFor === 'nothing'
    if (Silence.isBeyondChance(thing)) {
      const nobody = isCounted ? 'It is only counted' : 'Nobody repairs it'
      return say`${nobody}, and none came for ${Clock.span(silentFor)}.`
    }
    const [rate, itIs] = [errors / during, isCounted ? 'It is only counted' : 'It stays broken']
    // After a pause how many come in a day is known no more, and that they came back is its harm.
    if (Silence.isBetweenBursts(thing) || Often.isHardlyEver(rate)) return say`${itIs}.`

    const { count, more, each } = Often.of(rate)
    return say`${itIs}, and ${fact('rate', `about ${more}`)} ${count === 1 ? 'comes' : 'come'} ${each}.`
  },

  /** What happens to an error that stopped by itself when this person does nothing. */
  stopped: (stop: Stop, problem: ProblemInNews, now: number): Wording => {
    if (stop.is === 'silent') {
      return say`It stays open, though none came for ${Clock.span(stop.for)}.`
    }
    const amid = InRuns.amid(stop.runs, now - stop.since.cameOut, problem)
    return say`It stays open, though none came in ${amid} of newer versions.`
  },

  /** The same of one that came a single time. */
  once: say`It stays open, though it came only once.`,

  /** Where a repair stands, by the errors that came after it, or did not. */
  repair: (standing: RepairStanding, clock: Clock): Wording => {
    if (standing.state === 'repaired') {
      return say`The repair is out, and ${InRuns.none(standing.place)}.`
    }
    if (standing.state === 'being proven') {
      return beingProven(standing, clock)
    }

    const expected = Math.round(standing.expected)
    const isNumber = !Version.isCommit(standing.version)
    if (standing.state === 'back') {
      const its = isNumber ? say` in ${version(standing.version)}` : say``
      return didNotHold(its, standing.came, expected)
    }

    const errors = fact('expected', Count.of(expected, 'error'))
    const its = isNumber ? say`${version(standing.version)}` : say`its repair`
    if (standing.quietFor !== undefined) {
      return say`None came for ${Clock.span(standing.quietFor)} after ${its}, longer than they ever stayed away before.`
    }
    return say`${errors} were expected after ${its}, and none came.`
  },

  /** Whether an agent has a task, and whether it is alive. */
  inHand: (task: Task | null, clock: Clock): Wording => {
    if (task?.state === 'waiting' && task.givenBack) {
      return say`An agent gave it back, so it waits for the next one.`
    }
    if (task?.state !== 'in hand') return say`It waits for an agent.`

    const { question, lastSign, since } = task
    const chosen = question?.chosen
    if (chosen === null) return say`An agent has it, and waits for an answer.`

    const quiet = Task.quietFor(task, clock.now)
    // An agent may wait long for a build, so it is only told once another one may take it.
    const long = Task.isSilent(task, clock.now) ? Clock.whole(quiet) : null
    if (long) return say`An agent has it, and gave no sign for ${Count.of(long.count, long.unit)}.`

    return chosen !== undefined && chosen.at > lastSign
      ? say`An agent has it, and got an answer ${clock.ago(chosen.at)}.`
      : say`An agent has worked on it for ${Clock.span(clock.now - since)}.`
  },

  /** How many errors the last day brought, and how many of those to be expected it did not. */
  lately: (came: number, missed: number): Wording => {
    const day = 'In the last 24 hours'
    const errors = fact('errors', Count.of(came, 'error'))
    if (missed === 0) return say`${day} ${errors} came.`

    const were = missed === 1 ? 'was' : 'were'
    if (came > 0) {
      const about = fact('expected', `about ${Count.inDigits(missed)}`)
      return say`${day} ${errors} came, and ${about} that ${were} expected did not.`
    }
    const about = fact('expected', `about ${Count.of(missed, 'error')}`)
    return say`${day} ${about} ${were} expected, and none came.`
  },

  /** What stands under a chart: a moment, or a version. */
  at: (at: number, clock: Clock): Wording => say`${clock.time(at)}`,
  in: (name: string): Wording => say`${version(name)}`,

  needsYou: say`It waits for you.`,
  closed: say`Somebody closed it. If an error comes again, Reflex asks you again.`,

  /** Why Reflex closed it, as it was then. */
  closedByItself: ({ runs, during }: RanWithout, problem: ProblemInNews): Wording =>
    say`Reflex closed it, for none came in ${InRuns.amid(runs, during, problem)} of newer versions. If an error comes again, it is open again.`,
  onlyCounted: say`Somebody chose to only count it.`,
  madeByItsUser: say`It is an error of its user.`,
  ofItsUser: say`Its makers say that they cannot mend this, so nobody is asked to repair it.`,

  /** What a task tells of itself that no person put on the queue. */
  byItself: say`It went onto the queue by itself.`,

  /** That somebody let an agent do it. */
  byPerson: say`A person asked for it.`,

  /** The question that a kind of repair has earned. */
  trust: (held: number): Wording => {
    const repairs = fact('held', capital(Count.ofInWords(held, 'repair')))
    return say`${repairs} of one kind held. May the next go without you?`
  },

  /** Since when the page tells. */
  since: (since: number, clock: Clock): Wording => say`Since ${clock.moment(since)}.`,

  /** That a project did not answer, so that nobody takes its silence for health. */
  silent: (project: string): Wording =>
    say`${atStart(project)} did not answer, so nothing of it is counted here.`,

  /** When a project told something for the last time. */
  lastCame,

  /** The same of a project that was asked for something. */
  didNotAnswer: (project: string): Wording =>
    say`${atStart(project)} did not answer, so it may have more.`,

  /** How many things of one project need a person. */
  needs: (count: number): Wording => say`${needsOf(count)}.`,

  /** How many things a part has besides those that it shows. */
  more: (part: PartName, count: number): Wording => say`${moreOf(part, count)}.`,

  /** The same, with the projects that they are of, each of which has a page with more of them. */
  moreAt: (part: PartName, left: readonly HowMany[]): Wording => {
    const more = moreOf(
      part,
      left.reduce((sum, { count }) => sum + count, 0),
    )
    const each = left.map(({ project, count }) => {
      const at = say`at ${{ is: 'project', text: project, part }}`
      return left.length === 1 ? at : say`${Count.inDigits(count)} ${at}`
    })
    return say`${more}${left.length === 1 ? ' ' : ': '}${listed(each)}.`
  },
} as const
