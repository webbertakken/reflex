import type { News, ProblemInNews, Vital } from '@reflex/ledger'
import { Silence } from '@reflex/problems'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, Handover, listed } from './handover.ts'
import { HowMuch } from './how-much.ts'
import { MeasuredShort } from './measured-short.ts'
import { say, Wording } from './wording.ts'

/** How a project is, in the order in which somebody wants to know it. */
export type Health =
  | 'failing'
  | 'no answer'
  | 'has errors'
  | 'had errors'
  | 'silent'
  | 'in repair'
  | 'over budget'
  | 'well'

const WORDS: Readonly<Record<Health, string>> = {
  failing: 'Failing',
  'no answer': 'No answer',
  'has errors': 'Has errors',
  'had errors': 'Had errors',
  silent: 'Silent',
  'in repair': 'In repair',
  'over budget': 'Over budget',
  well: 'Well',
}

const ORDER = Object.keys(WORDS)

const HOURS = 24

/** So many errors in a day are more than a slip. */
const FEW = 3

/** Errors of which the next one is due within so long go on, and rarer ones only happen. */
const SOON = 6 * 3_600_000

/** From this share of all times on, whoever uses it meets it soon enough to call it broken (default). */
const MANY = 1 / 100

/** What broke within these hours is broken, however good the day was before it. */
const LATELY = 2

/** What a project is there for, in one number. */
export type VitalTold = {
  readonly count: string
  /** Whether it is worked out, and so only about right. */
  readonly isAbout: boolean
  /** As in `turns`, or `turn` where there was one. */
  readonly of: string
  readonly when: 'in 24 hours' | 'this month'
  /** Whether it is more or less than in the 24 hours before those, or null when nobody can tell. */
  readonly to: 'up' | 'down' | null
  /** As in `11 % more` or `41 the day before`, or null when that was not seen whole. */
  readonly before: string | null
  /** What goes without saying beside an arrow, as in ` than the day before`. */
  readonly than: string
}

/** The last 24 hours of a project. */
export type Beat = {
  readonly ran: readonly number[]
  readonly errors: readonly number[]
  /** The errors of what is repaired by now. */
  readonly mended: readonly number[]
  /** Whether it ran in every hour, and no error came. */
  readonly isPlain: boolean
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

/** Whether what goes on hits enough of those who use it, over the whole day or just now. */
const isFailing = (hurting: readonly ProblemInNews[], { ran }: News['pulse']): boolean =>
  [HOURS, LATELY].some((hours) => {
    const errors = sumOf(
      hurting.filter(isGoingOn).flatMap(({ hours: { came } }) => came.slice(-hours)),
    )
    return errors >= FEW && errors >= MANY * sumOf(ran.slice(-hours))
  })

const healthOf = (news: News, hurting: readonly ProblemInNews[]): Health => {
  const { problems, measured, pulse, lastMessage } = news
  const [worst] = hurting
  if (isFailing(hurting, pulse)) return 'failing'
  if (worst !== undefined) return isGoingOn(worst) ? 'has errors' : 'had errors'
  // What is only measured never tells a message.
  const isToSpeak = lastMessage !== null || measured === null
  if (isToSpeak && sumOf(pulse.ran) === 0) return 'silent'
  if (problems['in hand'].all + problems.waiting.all > 0) return 'in repair'
  return measured !== null && measured.over > 0 ? 'over budget' : 'well'
}

const DUE = 3_600_000

/** How often whoever uses it met an error, or null where it is not known how often it ran. */
const shareOf = ({ ran }: News['pulse'], errors: number): string | null => {
  const every = Math.round(sumOf(ran) / errors)
  if (every < 1) return null
  return every === 1 ? 'nearly every time' : `about one in ${Count.inDigits(every)} times`
}

/** What whoever uses it noticed. What broke is told where somebody decides about it. */
const causeOf = (hurting: readonly ProblemInNews[], pulse: News['pulse']): Wording | null => {
  const [worst] = hurting
  if (worst === undefined) return null

  const count = sumOf(hurting.map(lately))
  const share = shareOf(pulse, count)
  if (isGoingOn(worst)) {
    return share === null
      ? say`${Count.of(count, 'error')} in 24 hours, and more come.`
      : say`It goes wrong ${share}, and goes on.`
  }
  const silentFor = Math.min(...hurting.map(({ rate }) => rate.silentFor))
  const last = silentFor < DUE ? 'within the last hour' : `${Clock.span(silentFor)} ago`
  if (count === 1) return say`It went wrong once, ${last}.`
  return share === null
    ? say`${Count.of(count, 'error')} in 24 hours, the last one ${last}.`
    : say`It went wrong ${share}, last ${last}.`
}

/** What agents do there, and what they mended. */
const workOf = ({ problems }: News): Wording | null => {
  const [works, waits, watched, held] = (['in hand', 'waiting', 'repaired', 'proven'] as const).map(
    (state) => problems[state].all,
  )
  const now = [
    works ? say`an agent works on ${Count.ofInWords(works, 'problem')}` : null,
    waits ? say`${Count.inWords(waits)} ${waits === 1 ? 'waits' : 'wait'} for an agent` : null,
  ]
  const repairs = [
    held ? say`${Count.ofInWords(held, 'repair')} held` : null,
    watched
      ? say`${Count.ofInWords(watched, 'repair')} ${watched === 1 ? 'is' : 'are'} watched`
      : null,
  ]
  const all = [sentenceOf(now), sentenceOf(repairs)].filter((one) => one !== null)
  return all.length === 0 ? null : all.reduce((told, next) => say`${told} ${next}`)
}

/** Those that are there as one sentence, or null of none. */
const sentenceOf = (parts: readonly (Wording | null)[]): Wording | null => {
  const there = parts.filter((part) => part !== null)
  return there.length === 0 ? null : say`${capital(Wording.text(listed(there)))}.`
}

/** Less than this share more or less is as much as before, to anybody who only looks. */
const ALIKE = 0.05

/** As in `11 % more than the day before`. */
const besideBefore = (
  now: number,
  was: number | null,
): Pick<VitalTold, 'to' | 'before' | 'than'> => {
  if (was === null) return { to: null, before: null, than: '' }
  const isTold = now > 0 && was > 0 && HowMuch.of(now, was) !== null
  if (!isTold) return { to: null, before: `${Count.inDigits(was)} the day before`, than: '' }
  if (Math.abs(now / was - 1) < ALIKE) return { to: null, before: 'as many as before', than: '' }

  const { to, says } = HowMuch.turn(now, was)
  return says.endsWith('%')
    ? { to, before: `${says} ${to === 'up' ? 'more' : 'less'}`, than: ' than the day before' }
    : { to, before: says, than: ' the day before' }
}

/** A name of the makers can be any words, so only a plain plural is undone. */
const madeOne = (name: string): string => name.replace(/(?<!s|ie|[hosxz]e)s$/, '')

const WHO = {
  visitors: ['visitor', 'visitors'],
  visits: ['visit', 'visits'],
  repositories: ['repository', 'repositories'],
} as const

const namesOf = (counts: Vital['counts']): readonly [string, string] => {
  if (typeof counts === 'string') return WHO[counts]
  const name = counts.group.toLowerCase()
  return counts.called ?? [madeOne(name), name]
}

const vitalOf = ({ counts, each, lately: last24 }: Vital): VitalTold | null => {
  const [one, more] = namesOf(counts)
  const toldOf = (count: number, when: VitalTold['when'], isAbout: boolean) => ({
    count: Count.inDigits(count),
    isAbout,
    of: count === 1 ? one : more,
    when,
  })
  if (last24 !== null) {
    const { now, before, isWorkedOut } = last24
    return { ...toldOf(now, 'in 24 hours', isWorkedOut), ...besideBefore(now, before) }
  }

  const [month = null, last = null] = each.toReversed()
  return month === null
    ? null
    : {
        ...toldOf(month, 'this month', true),
        to: null,
        before: last === null ? null : `${Count.inDigits(last)} last month`,
        than: '',
      }
}

/** In how many hours there was any. */
const hoursWith = (each: readonly number[]): number => each.filter((count) => count > 0).length

const beatOf = ({ ran, errors, mended }: News['pulse']): Beat => {
  const [wrong, over, some] = [hoursWith(errors), hoursWith(mended), hoursWith(ran)]
  const said = [
    wrong ? `errors came in ${wrong} of 24 hours` : null,
    over ? `errors of what is repaired by now came in ${over}` : null,
    `it ran in ${some === HOURS ? 'all of them' : some}`,
  ].filter((part) => part !== null)
  const says =
    wrong || over
      ? listed(said.map((part) => say`${part}`))
      : say`Ran in ${some === HOURS ? 'all' : `${some} of`} 24 hours`
  const isPlain = some === HOURS && wrong + over === 0
  return { ran, errors, mended, isPlain, says: say`${capital(Wording.text(says))}.` }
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
  'has errors': { one: 'has errors', many: 'have errors' },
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
    const [cause, work] = [causeOf(hurting, news.pulse), workOf(news)]
    const silence = health === 'silent' ? Handover.lastCame(news.lastMessage, clock) : null
    const budget =
      health === 'over budget' && news.measured
        ? MeasuredShort.says(news.measured, 'measurement')
        : null
    const parts = [cause ?? silence ?? budget, work].filter((part) => part !== null)
    return {
      ...told,
      health,
      word: WORDS[health],
      says: parts.length === 0 ? say`No error.` : parts.reduce((all, part) => say`${all} ${part}`),
      vital: vitalOf(news.pulse.vital),
      beat: beatOf(news.pulse),
    }
  },

  /** How much of it there is, in words, as in `about 60 visitors in 24 hours, 11 % more than the day before`. */
  much: ({ count, isAbout, of, when, before, than }: VitalTold): string =>
    `${isAbout ? 'about ' : ''}${count} ${of} ${when}${before === null ? '' : `, ${before}${than}`}`,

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
