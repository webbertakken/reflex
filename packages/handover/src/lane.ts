import type { News, ProblemInNews, Vital } from '@reflex/ledger'
import { Silence } from '@reflex/problems'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, Handover, listed } from './handover.ts'
import { HowMuch } from './how-much.ts'
import { MeasuredShort } from './measured-short.ts'
import { Often } from './often.ts'
import { say, Wording } from './wording.ts'

/** How a project is, in the order in which somebody wants to know it. */
export type Health =
  | 'failing'
  | 'no answer'
  | 'had errors'
  | 'silent'
  | 'in repair'
  | 'over budget'
  | 'well'

const WORDS: Readonly<Record<Health, string>> = {
  failing: 'Failing',
  'no answer': 'No answer',
  'had errors': 'Had errors',
  silent: 'Silent',
  'in repair': 'In repair',
  'over budget': 'Over budget',
  well: 'Well',
}

const ORDER = Object.keys(WORDS)

/** So many errors in a day are more than a slip. */
const FEW = 3

/** Errors of which the next one is due within so long go on, and rarer ones only happen. */
const SOON = 6 * 3_600_000

/** What a project is there for, in one number. */
export type VitalTold = {
  readonly count: string
  /** As in `visitors today`. */
  readonly of: string
  /** Whether it is more or less than the day before by this hour, or null when nobody can tell. */
  readonly to: 'up' | 'down' | null
  /** As in `11 % more than yesterday` or `41 yesterday`, or null when that was not seen whole. */
  readonly before: string | null
}

/** The last 24 hours of a project. */
export type Beat = {
  readonly ran: readonly number[]
  readonly errors: readonly number[]
  readonly says: Wording
}

/** A project on the first page: how it is, how much of it there is, and why. */
export type Lane = {
  readonly project: string
  readonly health: Health
  readonly word: string
  readonly says: Wording
  readonly vital: VitalTold | null
  readonly beat: Beat | null
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

const lately = ({ hours }: ProblemInNews): number => sumOf(hours.came)

const isGoingOn = (problem: ProblemInNews): boolean => {
  const { rate } = problem
  return (
    lately(problem) >= FEW &&
    (rate.errors / rate.during) * SOON >= 1 &&
    !Silence.isBeyondChance(rate)
  )
}

/** What nobody mends yet, and what goes on although an agent has it: what goes on first, then what came most. */
const hurtingIn = ({ problems }: News): readonly ProblemInNews[] => {
  const nobodys = [problems.new, problems.back, problems.asking].flatMap(({ first }) => first)
  const agents = [problems['in hand'], problems.waiting].flatMap(({ first }) => first)
  return [
    ...nobodys.filter((problem) => lately(problem) > 0),
    ...agents.filter(isGoingOn),
  ].toSorted(
    (one, other) =>
      Number(isGoingOn(other)) - Number(isGoingOn(one)) || lately(other) - lately(one),
  )
}

const healthOf = (news: News, hurting: readonly ProblemInNews[]): Health => {
  const { problems, measured, pulse, lastMessage } = news
  const [worst] = hurting
  if (worst !== undefined) return isGoingOn(worst) ? 'failing' : 'had errors'
  // What is only measured never tells a message.
  const isToSpeak = lastMessage !== null || measured === null
  if (isToSpeak && sumOf(pulse.ran) === 0) return 'silent'
  if (problems['in hand'].all + problems.waiting.all > 0) return 'in repair'
  return measured !== null && measured.over > 0 ? 'over budget' : 'well'
}

const times = (count: number): string => {
  if (count === 1) return 'once'
  return count === 2 ? 'twice' : `${Count.inDigits(count)} times`
}

const ended = (heading: Wording): Wording =>
  /[.!?]$/.test(heading.map(({ text }) => text).join('')) ? heading : say`${heading}.`

const causeOf = (hurting: readonly ProblemInNews[]): Wording | null => {
  const [worst, ...others] = hurting
  if (worst === undefined) return null

  const { rate } = worst
  const often = rate.errors / rate.during
  const { count, more, each } = Often.of(often)
  const goesOn = isGoingOn(worst) && !Often.isHardlyEver(often)
  const andMore = goesOn ? `, and about ${more} ${count === 1 ? 'comes' : 'come'} ${each}` : ''
  const beside =
    others.length === 0
      ? ''
      : ` ${capital(Count.ofInWords(others.length, 'other problem'))} came as well.`
  return say`${ended(Handover.heading(worst))} It came ${times(lately(worst))} in 24 hours${andMore}.${beside}`
}

/** What agents do there, and what they mended. */
const workOf = ({ problems }: News): Wording | null => {
  const [works, waits, watched, held] = (['in hand', 'waiting', 'repaired', 'proven'] as const).map(
    (state) => problems[state].all,
  )
  const parts = [
    works ? say`an agent works on ${Count.ofInWords(works, 'problem')}` : null,
    waits ? say`${Count.inWords(waits)} ${waits === 1 ? 'waits' : 'wait'} for an agent` : null,
    held ? say`${Count.ofInWords(held, 'repair')} held` : null,
    watched
      ? say`${Count.ofInWords(watched, 'repair')} ${watched === 1 ? 'is' : 'are'} watched`
      : null,
  ].filter((part) => part !== null)
  return parts.length === 0 ? null : say`${capital(Wording.text(listed(parts)))}.`
}

/** What is counted, by one where there is one. Makers may call a group by any word, so only a plain plural is undone. */
const nameOf = (counts: Vital['counts'], count: number): string => {
  const name = typeof counts === 'string' ? counts : counts.group.toLowerCase()
  if (count !== 1) return name
  return name === 'repositories' ? 'repository' : name.replace(/(?<!s|ie|[hosxz]e)s$/, '')
}

/** Less than this share more or less is as much as before, to anybody who only looks. */
const ALIKE = 0.05

/** As in `11 % more than yesterday` and `3 times yesterday`, beside what that had brought by this hour. */
const besideYesterday = (today: number, byNow: number): Pick<VitalTold, 'to' | 'before'> | null => {
  const isTold = today > 0 && byNow > 0 && HowMuch.of(today, byNow) !== null
  if (!isTold) return null
  if (Math.abs(today / byNow - 1) < ALIKE) return { to: null, before: 'as many as yesterday' }

  const { to, says } = HowMuch.turn(today, byNow)
  const more = says.endsWith('%') ? `${says} ${to === 'up' ? 'more' : 'less'} than` : says
  return { to, before: `${more} yesterday` }
}

const vitalOf = ({ counts, each, byNow }: Vital): VitalTold | null => {
  const [today = null, before = null] = each.toReversed()
  if (today === null) return null

  const [now, last] =
    counts === 'repositories' ? ['this month', 'last month'] : ['today', 'yesterday']
  return {
    count: Count.inDigits(today),
    of: `${nameOf(counts, today)} ${now}`,
    ...((byNow === null ? null : besideYesterday(today, byNow)) ?? {
      to: null,
      before: before === null ? null : `${Count.inDigits(before)} ${last}`,
    }),
  }
}

/** In how many hours there was any. */
const hoursWith = (each: readonly number[]): string =>
  Count.inDigits(each.filter((count) => count > 0).length)

const beatOf = ({ ran, errors }: News['pulse']): Beat => {
  const says = errors.some((count) => count > 0)
    ? say`Errors came in ${hoursWith(errors)} of 24 hours, and it ran in ${hoursWith(ran)}.`
    : say`Ran in ${ran.every((count) => count > 0) ? 'all' : `${hoursWith(ran)} of`} 24 hours.`
  return { ran, errors, says }
}

const listOf = (names: readonly string[]): Wording => {
  const [first, second, third] = names.map((text) => say`${{ is: 'name', text }}`)
  if (first === undefined || names.length > 3)
    return say`${capital(Count.ofInWords(names.length, 'project'))}`
  if (second === undefined) return first
  return third === undefined ? say`${first} and ${second}` : say`${first}, ${second} and ${third}`
}

/** What is said of the projects that are worst off. */
const TOGETHER = {
  failing: { one: 'is failing', many: 'are failing' },
  'no answer': { one: 'did not answer', many: 'did not answer' },
  'had errors': { one: 'had errors', many: 'had errors' },
  silent: { one: 'is silent', many: 'are silent' },
  'in repair': { one: 'is in repair', many: 'are in repair' },
} as const

export const Lane = {
  of: (project: string, news: News | null, clock: Clock): Lane => {
    const told = { project }
    if (news === null) {
      const health = 'no answer'
      return {
        ...told,
        health,
        word: WORDS[health],
        says: say`Nothing of it is counted here.`,
        vital: null,
        beat: null,
      }
    }

    const hurting = hurtingIn(news)
    const health = healthOf(news, hurting)
    const [cause, work] = [causeOf(hurting), workOf(news)]
    const silence = health === 'silent' ? Handover.lastCame(news.lastMessage, clock) : null
    const budget =
      health === 'over budget' && news.measured
        ? MeasuredShort.says(news.measured, 'measurement')
        : null
    const parts = [cause ?? silence ?? budget, work].filter((part) => part !== null)
    const errors = sumOf(news.pulse.errors)
    const calm =
      errors === 0
        ? say`No error in 24 hours.`
        : say`${Count.of(errors, 'error')} in 24 hours, all looked after.`
    return {
      ...told,
      health,
      word: WORDS[health],
      says: parts.length === 0 ? calm : parts.reduce((all, part) => say`${all} ${part}`),
      vital: vitalOf(news.pulse.vital),
      beat: beatOf(news.pulse),
    }
  },

  /** What needs a look first. Those that are alike stay in the order of their names. */
  inOrder: (lanes: readonly Lane[]): readonly Lane[] =>
    lanes.toSorted((one, other) => ORDER.indexOf(one.health) - ORDER.indexOf(other.health)),

  /** How all of them are, by those that are worst off, as in `Tram is failing.` */
  together: (lanes: readonly Lane[]): Wording => {
    const [worst] = Lane.inOrder(lanes)
    if (worst === undefined || worst.health === 'well') return say`All is well.`
    if (worst.health === 'over budget') return say`No project fails.`

    const alike = lanes.filter(({ health }) => health === worst.health)
    const { one, many } = TOGETHER[worst.health]
    return say`${listOf(alike.map(({ project }) => project))} ${alike.length === 1 ? one : many}.`
  },
} as const
