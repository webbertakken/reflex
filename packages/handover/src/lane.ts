import type { News, ProblemInNews, Vital } from '@reflex/ledger'
import { BadTold } from './bad-told.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital, Handover, listed } from './handover.ts'
import { addressOf } from './happenings.ts'
import { Harm } from './harm.ts'
import { HowMuch } from './how-much.ts'
import { MeasuredShort } from './measured-short.ts'
import { UsualDay } from './usual-day.ts'
import { VitalWords } from './vital-words.ts'
import { say, Wording } from './wording.ts'

/** How a project is, in the order in which somebody wants to know it. */
export type Health =
  | 'failing'
  | 'no answer'
  | 'has errors'
  | 'had errors'
  | 'silent'
  | 'in repair'
  | 'being renewed'
  | 'over budget'
  | 'well'

const WORDS: Readonly<Record<Health, string>> = {
  failing: 'Failing',
  'no answer': 'No answer',
  'has errors': 'Has errors',
  'had errors': 'Had errors',
  silent: 'Silent',
  'in repair': 'In repair',
  'being renewed': 'Being renewed',
  'over budget': 'Over budget',
  well: 'Well',
}

const ORDER = Object.keys(WORDS)

const HOURS = 24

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
  /** As in `the day before 41`, or null when that was not seen whole. */
  readonly before: string | null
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

/** One reason why a project is as it is, with what it is called and where all of it stands. */
export type Reason = {
  readonly about: Wording
  /** Behind the address of its project, as in `27`. */
  readonly at: string
  /** What follows on that at once, with its own space or comma. */
  readonly says: Wording
  /** Where somebody asks why, in the same way, or null where its own page has what can be done. */
  readonly ask: string | null
}

/** A project on the first page: how it is, how much of it there is, and why. */
export type Lane = {
  readonly project: string
  readonly health: Health
  readonly word: string
  /** What hurts most, and what its makers call bad. */
  readonly reasons: readonly Reason[]
  /** What else there is to say, or nothing where the reasons say it all. */
  readonly says: Wording | null
  /** One in so many meets what hurts most there. */
  readonly each: number
  readonly vital: VitalTold | null
  readonly beat: Beat | null
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

const lately = ({ hours }: ProblemInNews): number => sumOf(hours.came)

/** What goes on first, by how many meet it, and then what came last, for that is what the columns end with. */
const byPressing = (one: ProblemInNews, other: ProblemInNews): number =>
  one.rate.goesOn || other.rate.goesOn
    ? Harm.byWorst(one, other)
    : one.rate.silentFor - other.rate.silentFor

/** What nobody mends yet, and what goes on although an agent has it: what hurts most first. */
const hurtingIn = ({ problems }: News): readonly ProblemInNews[] => {
  const nobodys = [problems.new, problems.back, problems.asking].flatMap(({ first }) => first)
  const agents = [problems['in hand'], problems.waiting].flatMap(({ first }) => first)
  return [
    ...nobodys.filter((problem) => lately(problem) > 0),
    ...agents.filter(({ rate }) => rate.goesOn),
  ].toSorted(byPressing)
}

/** A run that comes once a day may be this late before it is missed (default). */
const LATEST = 25 * 3_600_000

const isSilent = ({ lastMessage, measured, pulse }: News, { now }: Clock): boolean => {
  if (sumOf(pulse.ran) > 0) return false
  // What is only measured never tells a message.
  return lastMessage === null ? measured === null : now - lastMessage > LATEST
}

const healthOf = (news: News, hurting: readonly ProblemInNews[], clock: Clock): Health => {
  const { problems, measured, pulse } = news
  const [worst] = hurting
  if (worst !== undefined && Harm.isBroken(worst, sumOf(pulse.ran))) return 'failing'
  if (worst !== undefined) return worst.rate.goesOn ? 'has errors' : 'had errors'
  if (isSilent(news, clock)) return 'silent'
  if (problems['in hand'].all + problems.waiting.all > 0) return 'in repair'
  return measured !== null && MeasuredShort.isOver(measured, clock.now) ? 'over budget' : 'well'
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

/** What became of it, or who has it. */
const afterOf = ({ standing, task }: ProblemInNews): string => {
  if (standing.state === 'back') return ' Its repair did not hold.'
  if (task?.state === 'waiting') return ' It waits for an agent.'
  return task?.state === 'in hand' ? ' An agent works on it.' : ''
}

const problemIn = (problem: ProblemInNews): Reason => ({
  about: Handover.heading(problem),
  at: String(problem.number),
  ask: null,
  says: say` ${Harm.of(problem).says}${afterOf(problem)}`,
})

/** Whether it is a day like the others, which the day before alone does not say. */
const unusualIn = ({ pulse: { vital } }: News): readonly Reason[] => {
  const far = UsualDay.farFrom(vital)
  if (far === null) return []
  const [, more] = namesOf(vital.counts)
  return [
    {
      about: say`Far ${far.is} ${more} than usual`,
      at: 'happened',
      ask: null,
      says: say`, for a usual day brings ${Count.inDigits(far.usual)}.`,
    },
  ]
}

/** So much of what a project is there for has to be bad before its lane says so (default). */
const FELT = { share: 1 / 20, least: 3 } as const

/** What its makers call bad is no error, so it changes nothing of how the project is. */
const badIn = ({ pulse: { bad, vital } }: News): readonly Reason[] => {
  const all = vital.lately?.now ?? 0
  if (bad === null || bad.count < Math.max(FELT.least, all * FELT.share)) return []
  const each = Math.round(all / bad.count)
  const share =
    bad.isOfVital && each > 1 ? `, about one to every ${each} ${namesOf(vital.counts)[1]}` : ''
  const became = BadTold.became(bad.count, bad.became)
  return [
    {
      about: say`${bad.name}`,
      at: bad.event === null ? 'happened' : `happened/${addressOf(bad.event)}`,
      ask: bad.event && BadTold.askAt(bad.event, bad.day),
      says: say`, ${Count.of(bad.count, 'time')} in 24 hours${share}.${became === null ? '' : ` ${became}`}`,
    },
  ]
}

/** Those that are there as one sentence, or null of none. */
const sentenceOf = (parts: readonly (Wording | null)[]): Wording | null => {
  const there = parts.filter((part) => part !== null)
  return there.length === 0 ? null : say`${capital(Wording.text(listed(there)))}.`
}

/** Less than this share more or less is as much as before, to anybody who only looks. */
const ALIKE = 0.05

/** What was before it, and whether that is more or less by more than chance brings. */
const besideBefore = (now: number, was: number | null): Pick<VitalTold, 'to' | 'before'> => {
  if (was === null) return { to: null, before: null }
  const isTold = now > 0 && was > 0 && HowMuch.of(now, was) !== null
  const to = !isTold || Math.abs(now / was - 1) < ALIKE ? null : now > was ? 'up' : 'down'
  return { to, before: `the day before ${Count.inDigits(was)}` }
}

/** A name of the makers can be any words, so only a plain plural is undone. */
const madeOne = (name: string): string => name.replace(/(?<!s|ie|[hosxz]e)s$/, '')

const namesOf = (counts: Vital['counts']): readonly [string, string] => {
  if (typeof counts === 'string') return VitalWords.who[counts]
  const name = counts.group.toLowerCase()
  const words = VitalWords.ofGroup(counts.called, name)
  if (words !== null) return words
  // As in `The daily run`, of which nobody can say how many there were.
  return /^(?:the|an?) /.test(name) ? [`time ${name}`, `times ${name}`] : [madeOne(name), name]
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
        before: last === null ? null : `last month ${Count.inDigits(last)}`,
      }
}

/** In how many hours there was any. */
const hoursWith = (each: readonly number[]): number => each.filter((count) => count > 0).length

const beatOf = ({ ran, errors, mended }: News['pulse']): Beat => {
  const [wrong, over, some] = [hoursWith(errors), hoursWith(mended), hoursWith(ran)]
  const said = [
    wrong ? `errors came in ${wrong} of 24 hours` : null,
    over ? `errors of what is repaired by now came in ${over}` : null,
    some === HOURS ? null : `it ran in ${some}`,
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
  'being renewed': { one: 'is being renewed', many: 'are being renewed' },
} as const

/** Of a project that told nothing. */
const unseen = (project: string, health: Health, says: string): Lane => ({
  project,
  health,
  word: WORDS[health],
  reasons: [],
  says: say`${says}`,
  each: Infinity,
  vital: null,
  beat: null,
})

export const Lane = {
  /** What became of a problem, or who has it, with its own space before it. */
  after: afterOf,

  /** Of a project whose new version is being put in place, which says nothing of how it is. */
  renewed: (project: string): Lane =>
    unseen(
      project,
      'being renewed',
      'Its new version is being put in place, which takes some seconds.',
    ),

  of: (project: string, news: News | null, clock: Clock): Lane => {
    if (news === null) return unseen(project, 'no answer', 'Nothing of it is counted here.')

    const hurting = hurtingIn(news)
    const health = healthOf(news, hurting, clock)
    const [worst] = hurting
    const isQuiet = news.lastMessage !== null && sumOf(news.pulse.ran) === 0
    const silence =
      isQuiet || health === 'silent' ? Handover.lastCame(news.lastMessage, clock) : null
    const budget =
      health === 'over budget' && news.measured ? MeasuredShort.says(news.measured, clock) : null
    const others = [silence ?? budget, workOf(news)].filter((part) => part !== null)
    const reasons = [
      ...(worst === undefined ? [] : [problemIn(worst)]),
      ...unusualIn(news),
      ...badIn(news),
    ]
    return {
      project,
      health,
      word: WORDS[health],
      reasons,
      says:
        // What agents do stands on the page as well, and is left out beside something that hurts.
        worst !== undefined || (reasons.length > 0 && others.length === 0)
          ? null
          : others.length === 0
            ? say`No error.`
            : others.reduce((all, part) => say`${all} ${part}`),
      each: worst === undefined ? Infinity : Harm.each(worst),
      vital: vitalOf(news.pulse.vital),
      beat: beatOf(news.pulse),
    }
  },

  /** How much of it there is, in words, as in `about 60 visitors in 24 hours, 11 % more than the day before`. */
  much: ({ count, isAbout, of, when, before }: VitalTold): string =>
    `${isAbout ? 'about ' : ''}${count} ${of} ${when}${before === null ? '' : `, ${before}`}`,

  /** All that is said of it, for where nothing leads on. */
  why: ({ reasons, says }: Lane): Wording =>
    [
      ...reasons.map(({ about, says: more }) => say`${about}${more}`),
      ...(says === null ? [] : [says]),
    ].reduce((all, part) => say`${all} ${part}`),

  /** What needs a look first: by its health, by how many meet what hurts there, and by how much there is to say. */
  inOrder: (lanes: readonly Lane[]): readonly Lane[] =>
    lanes.toSorted(
      (one, other) =>
        ORDER.indexOf(one.health) - ORDER.indexOf(other.health) ||
        (one.each === other.each ? 0 : one.each - other.each) ||
        other.reasons.length - one.reasons.length,
    ),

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
