import type { AboutFault, AboutProblem } from '@reflex/ledger'
import { Silence, type Came, type KnownSentence } from '@reflex/problems'
import { Task } from '@reflex/tasks'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import type { FactName } from './fact.ts'
import { Often } from './often.ts'
import type { HowMany, PartName } from './parts.ts'
import { say, type Part, type Wording } from './wording.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const YEAR = 365 * DAY

/** Without a message for so long, the page says so: silence may be a fault as well. */
const SILENCE = HOUR

/** Without a sign for so long, the page says that an agent gave none. */
const NO_SIGN = HOUR / 6

/** What the things of a part do that it has no room for. */
const MORE = {
  Decide: { one: 'needs you', many: 'need you' },
  Check: { one: 'needs you', many: 'need you' },
  Look: { one: 'goes on without you', many: 'go on without you' },
  'Only counted': { one: 'is only counted', many: 'are only counted' },
} as const satisfies { readonly [name in PartName]: object }

/** What went on since a person last looked. */
export type Meanwhile = {
  /** Whether there are projects, and none of them answered. */
  readonly isSilent: boolean
  readonly since: number
  /** When the last message of any project came, or null when there never was one. */
  readonly lastMessage: number | null
  /** How many things stand under Decide and Check. */
  readonly needYou: number
  /** How many stand under Look. */
  readonly goOn: number
  readonly came: number
  readonly proven: number
  readonly failed: number
}

/** What the errors of a problem say of themselves. */
export type SaidByErrors = {
  readonly sentence: KnownSentence | null
  /** The file of the makers in which an unknown error arose, where that is known. */
  readonly file: string | null
  readonly step: string
}

/** What was counted of a problem. */
export type CountedProblem = {
  readonly errors: number
  /** Worked out from shared numbers, or null where no repositories are counted. */
  readonly repositories: number | null
  readonly first: number
  /** The versions that had the error. */
  readonly versions: readonly string[]
}

export type WaitsFor =
  | ({
      readonly waitsFor: 'a go' | 'nothing'
    } & Came)
  | { readonly waitsFor: 'an answer' }
  | { readonly waitsFor: 'trust' }

/** Where a repair stands: what `Problem.standing` tells, and what only the page needs to know. */
export type RepairStanding = { readonly version: string } & (
  | { readonly state: 'repaired' }
  | {
      readonly state: 'being proven'
      readonly runs: number
      /** When it is proven if things go on like this, or null when that can never be. */
      readonly provenAt: number | null
    }
  | { readonly state: 'proven'; readonly expected: number }
  | { readonly state: 'back'; readonly expected: number; readonly came: number }
)

export const fact = (name: FactName, text: string): Part => ({ is: 'fact', text, fact: name })

const you = (text: string): Part => ({ is: 'you', text })

/** What must be copied to the letter: a version, or a file. */
const version = (text: string): Part => ({ is: 'version', text })

export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** A project at the beginning of a sentence. One with its account is an address, and stays as it is. */
const atStart = (project: string): string => (project.includes('/') ? project : capital(project))

/** What is worked out can round to nothing, where something is known to be there. */
const atLeastOne = (estimated: number): number => Math.max(1, Math.round(estimated))

/** As in `a, b, and c`. */
export const listed = (sentences: readonly Wording[]): Wording =>
  sentences.reduce((list, next, index) =>
    index === sentences.length - 1 ? say`${list}, and ${next}` : say`${list}, ${next}`,
  )

const whatWentOn = ({ came, proven, failed }: Meanwhile): Wording => {
  const happened = [
    came > 0 && say`${fact('came', Count.of(came, 'problem'))} came`,
    proven > 0 &&
      say`${fact('proven', Count.of(proven, 'repair'))} ${proven === 1 ? 'was' : 'were'} proven`,
    failed > 0 &&
      say`${fact('failed', proven > 0 ? Count.inDigits(failed) : Count.of(failed, 'repair'))} did not hold`,
  ].filter((sentence) => sentence !== false)

  return happened.length === 0 ? say`no problem came` : listed(happened)
}

const needsOf = (needYou: number): Wording => {
  const things = you(capital(Count.ofInWords(needYou, 'thing')))
  return say`${things} ${needYou === 1 ? 'needs' : 'need'} you`
}

const lastCame = (lastMessage: number | null, clock: Clock): Wording =>
  lastMessage === null
    ? say`No message came yet.`
    : say`The last message came ${clock.ago(lastMessage)}.`

const moreOf = (part: PartName, count: number): string =>
  `${Count.inDigits(count)} more ${count === 1 ? MORE[part].one : MORE[part].many}`

const headline = ({ needYou, goOn }: Meanwhile, silence: number): Wording => {
  const quiet = silence >= SILENCE ? Clock.whole(silence) : null
  const silent = quiet && say`no message came for ${Count.ofInWords(quiet.count, quiet.unit)}`
  if (needYou === 0) {
    return silent ? say`Nothing needs you, but ${silent}.` : say`Nothing needs you.`
  }

  const need = needsOf(needYou)
  if (silent) return say`${need}, and ${silent}.`
  return goOn > 0 ? say`${need}. The rest went on without you.` : say`${need}.`
}

const fromVersions = (versions: readonly string[], errors: number): Wording => {
  const [one, other] = versions.map(version)
  if (one === undefined) return say``
  if (other === undefined) return errors === 1 ? say`, from ${one}` : say`, all from ${one}`

  return versions.length === 2
    ? say`, from ${one} and ${other}`
    : say`, from ${fact('versions', Count.of(versions.length, 'version'))}`
}

const beingProven = (its: Part, runs: number, provenAt: number | null, clock: Clock): Wording => {
  const none = say`No error came in ${fact('runs', Count.of(runs, 'run'))} of ${its}.`

  if (provenAt === null) return say`${none} Too few came before to prove the repair.`
  return provenAt - clock.now > YEAR
    ? say`${none} As things go now, it is proven in more than a year.`
    : say`${none} It is proven ${clock.toCome(provenAt)}, if none comes.`
}

const didNotHold = (its: Part, came: number, expected: number): Wording => {
  const errors = fact('after-repair', Count.of(came, 'error'))
  const failed = say`The repair in ${its} did not hold: ${errors} came after it`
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
    const { lastMessage, since, needYou, isSilent } = meanwhile
    if (isSilent) {
      return {
        headline: say`No project answers.`,
        below: say`Nothing is known here until one does.`,
      }
    }
    // What is measured can need somebody before anybody tells anything else.
    if (lastMessage === null && needYou === 0) {
      return {
        headline: say`No message came yet.`,
        below: say`The first one is counted here as soon as it comes.`,
      }
    }

    const silence = clock.now - (lastMessage ?? clock.now)
    const wentOn = say`In ${Clock.span(clock.now - since)} ${whatWentOn(meanwhile)}.`
    return {
      headline: headline(meanwhile, silence),
      below:
        needYou === 0 && silence < SILENCE
          ? say`${wentOn} ${lastCame(lastMessage, clock)}`
          : wentOn,
    }
  },

  /** What a problem is called: what its known sentence means, or where an error came that nobody knows yet. */
  /** What a why is about: a problem by its heading, or a fault by its words. */
  about: (about: AboutProblem | AboutFault): Wording =>
    'words' in about ? [{ is: 'version', text: about.words }] : Handover.heading(about),

  heading: ({ sentence, file, step }: SaidByErrors): Wording => {
    if (sentence !== null) return say`${sentence.means ?? sentence.words}`
    const where = say`in the step "${step}"`
    return file === null
      ? say`An unknown error ${where}.`
      : say`An unknown error in ${version(file)}, ${where}.`
  },

  /** How often it came, where, since when and from which versions. */
  counted: ({ errors, repositories, first, versions }: CountedProblem, clock: Clock): Wording => {
    const many = fact('errors', Count.of(errors, 'error'))
    const where =
      repositories === null
        ? say``
        : say` in ${fact('repositories', `about ${Count.of(atLeastOne(repositories), 'repository')}`)}`

    return say`${many}${where} since ${clock.moment(first)}${fromVersions(versions, errors)}.`
  },

  /** What happens when this person does nothing, which stands above the buttons. */
  withoutYou: (thing: WaitsFor): Wording => {
    if (thing.waitsFor === 'an answer') return say`The agent stands still.`
    if (thing.waitsFor === 'trust') return say`The next one waits for you.`

    const { errors, during, silentFor, waitsFor } = thing
    const [rate, itIs] = [
      errors / during,
      waitsFor === 'nothing' ? 'It is only counted' : 'It waits',
    ]
    if (Silence.isBeyondChance(thing)) {
      return say`${itIs}, and none came for ${Clock.span(silentFor)}.`
    }
    if (Often.isHardlyEver(rate)) return say`${itIs}.`

    const { count, more, each } = Often.of(rate)
    return say`${itIs}, and ${fact('rate', `about ${more}`)} ${count === 1 ? 'comes' : 'come'} ${each}.`
  },

  /** Where a repair stands, by the errors that came after it, or did not. */
  repair: (standing: RepairStanding, clock: Clock): Wording => {
    const its = version(standing.version)
    if (standing.state === 'repaired') return say`The repair is in ${its}, which did not run yet.`
    if (standing.state === 'being proven') {
      return beingProven(its, standing.runs, standing.provenAt, clock)
    }

    const expected = Math.round(standing.expected)
    if (standing.state === 'back') return didNotHold(its, standing.came, expected)

    const errors = fact('expected', Count.of(expected, 'error'))
    return say`${errors} were expected after ${its}, and none came.`
  },

  /** Whether an agent has a task, and whether it is alive. */
  inHand: (task: Task | null, clock: Clock): Wording => {
    if (task?.state === 'waiting' && task.givenBack) {
      return say`An agent gave it back, so it waits for the next one.`
    }
    if (task?.state !== 'in hand') return say`It waits for an agent.`

    const { question, lastSign } = task
    const chosen = question?.chosen
    if (chosen === null) return say`An agent has it, and waits for an answer.`

    const quiet = Task.quietFor(task, clock.now)
    const long = quiet >= NO_SIGN ? Clock.whole(quiet) : null
    if (long) return say`An agent has it, and gave no sign for ${Count.of(long.count, long.unit)}.`

    return chosen !== undefined && chosen.at > lastSign
      ? say`An agent has it, and got an answer ${clock.ago(chosen.at)}.`
      : say`An agent has it, and gave a sign ${clock.ago(lastSign)}.`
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
  onlyCounted: say`Somebody chose to only count it.`,
  madeByItsUser: say`It is an error of its user.`,
  ofItsUser: say`It is an error of its user, so nobody here is asked to repair it.`,

  /** What a task tells of itself that no person put on the queue. */
  byItself: say`It went onto the queue by itself.`,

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
