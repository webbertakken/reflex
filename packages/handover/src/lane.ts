import type { MeasuredBriefly, News, ProblemInNews, Vital } from '@reflex/ledger'
import { HowBad } from '@reflex/messages'
import { BadAsk } from './bad-ask.ts'
import { BadTold } from './bad-told.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Due } from './due.ts'
import { ErrorsTold } from './errors-told.ts'
import { FirstMessage } from './first-message.ts'
import { capital, Handover, listed } from './handover.ts'
import { addressOf } from './happenings.ts'
import { Harm } from './harm.ts'
import { HowMuch, type Judged } from './how-much.ts'
import { MeasuredShort } from './measured-short.ts'
import { UsualDay } from './usual-day.ts'
import { VitalWords } from './vital-words.ts'
import { say, Wording } from './wording.ts'

/** How a project is, in the order in which somebody wants to know it. */
export type Health =
  | 'failing'
  | 'no answer'
  | 'has errors'
  | 'quiet again'
  | 'late'
  | 'silent'
  | 'in repair'
  | 'being renewed'
  | 'over budget'
  | 'new'
  | 'well'

const WORDS: Readonly<Record<Health, string>> = {
  failing: 'Failing',
  'no answer': 'No answer',
  'has errors': 'Has errors',
  'quiet again': 'Quiet again',
  late: 'Late',
  silent: 'Silent',
  'in repair': 'In repair',
  'being renewed': 'Being renewed',
  'over budget': 'Over budget',
  new: 'New',
  well: 'Well',
}

const ORDER = Object.keys(WORDS)

const HOURS = 24

/** What a project is there for, in one number, or of what runs by the clock the time of the last one. */
export type VitalTold = {
  readonly is: 'count' | 'time'
  readonly count: string
  /** Whether it is worked out, and so only about right. */
  readonly isAbout: boolean
  /** As in `turns`, or `turn` where there was one. */
  readonly of: string
  /** As in `in 24 hours` or `this month`, and of a time its day, as in `yesterday`. */
  readonly when: string
  /** Whether it is more or less than in the 24 hours before those, or null when nobody can tell. */
  readonly to: 'up' | 'down' | null
  /** Whether that is good or bad news, where its makers say what more of it is. */
  readonly judged: Judged
  /** As in `the day before 41`, or null when that was not seen whole. */
  readonly before: string | null
}

/** The last 24 hours of a project. */
export type Beat = {
  /** How much came of what it is there for, or how often it ran where nobody knows that by the hour. */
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
  /** Behind the address of its project, as in `27`, or null for the page of the project itself. */
  readonly at: string | null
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
  /** What takes its place where only the first reason is told, or null where that is the same. */
  readonly saysInShort: Wording | null
  /** One in so many meets what hurts most there, or what its makers call bad. */
  readonly each: number
  readonly vital: VitalTold | null
  readonly beat: Beat | null
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

const lately = ({ hours }: ProblemInNews): number => sumOf(hours.came)

/** What nobody mends yet, and what goes on although an agent has it: what hurts most first. */
const hurtingIn = ({ problems }: News): readonly ProblemInNews[] => {
  const nobodys = [problems.new, problems.back, problems.asking].flatMap(({ first }) => first)
  const agents = [problems['in hand'], problems.waiting].flatMap(({ first }) => first)
  return [
    ...nobodys.filter((problem) => lately(problem) > 0),
    ...agents.filter(({ rate }) => rate.goesOn),
  ].toSorted(Harm.byWorst)
}

const isSilent = ({ lastMessage, pulse }: News, { now }: Clock): boolean => {
  if (sumOf(pulse.ran) > 0) return false
  // What is only measured never tells a message.
  return lastMessage !== null && Due.isMissed(pulse.vital, lastMessage, now)
}

const healthOf = (news: News, hurting: readonly ProblemInNews[], clock: Clock): Health => {
  const { problems, measured, pulse } = news
  const [worst] = hurting
  if (worst !== undefined && Harm.isBroken(worst, sumOf(pulse.ran))) return 'failing'
  if (worst !== undefined) return worst.rate.goesOn ? 'has errors' : 'quiet again'
  if (isSilent(news, clock)) {
    return Due.isKnown(pulse.vital) && runOf(pulse, news.lastMessage, clock) ? 'late' : 'silent'
  }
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

const problemIn = (problem: ProblemInNews): Reason => {
  const { what, errors } = Harm.told(problem)
  return {
    about: what,
    at: String(problem.number),
    ask: null,
    says: say`${errors === null ? '' : say` ${errors}`}${afterOf(problem)}`,
  }
}

/** What the page asks beside it is told there, so that the same is not read twice. */
const askedIn = (problem: ProblemInNews): Reason => {
  const { is } = Harm.of(problem)
  const goes = is === 'goes on' || is === 'comes and goes' ? ` ${is}, and` : ''
  return {
    about: say`Problem ${String(problem.number)}`,
    at: String(problem.number),
    ask: null,
    says: say`${goes} waits for you. ${Harm.last(problem)}.`,
  }
}

/**
 * What hurts most, and what came last where that is another one, for the columns end with it. What
 * goes on is told alone.
 */
const problemsIn = (
  hurting: readonly ProblemInNews[],
  asked: readonly string[],
): readonly Reason[] => {
  const [worst] = hurting
  if (worst === undefined) return []
  if (asked.includes(String(worst.number))) return [askedIn(worst)]

  const [last = worst] = hurting.toSorted((one, other) => one.rate.silentFor - other.rate.silentFor)
  const isLater = !worst.rate.goesOn && last.rate.silentFor < worst.rate.silentFor
  return [problemIn(worst), ...(isLater ? [problemIn(last)] : [])]
}

/** What is measured and over its budget. */
const slowIn = (measured: MeasuredBriefly, clock: Clock): readonly Reason[] => {
  const more = MeasuredShort.more(measured, clock)
  return [
    {
      about: MeasuredShort.headline(measured, clock),
      at: 'measured',
      ask: null,
      says: more === null ? say`` : say` ${more}`,
    },
  ]
}

/** Whether it is a day like the others, which the day before alone does not say. */
const unusualIn = ({ pulse: { vital } }: News): readonly Reason[] => {
  const far = UsualDay.farFrom(vital)
  if (far === null) return []
  const [, more] = VitalWords.namesOf(vital.counts)
  return [
    {
      about: say`Far ${far.is} ${more} than usual`,
      at: 'happened',
      ask: null,
      says: say`, for a usual day brings ${Count.inDigits(far.usual)}.`,
    },
  ]
}

const lastDayOf = ({ lately: last24 }: Vital): number => last24?.now ?? 0

/** What its makers call bad is no error, so it changes nothing of how the project is. */
const badIn = (
  { pulse: { bad, felt, vital } }: News,
  asked: readonly string[],
): readonly Reason[] => {
  if (bad === null || !HowBad.isFelt(bad.count, lastDayOf(vital))) return []
  const at = bad.event === null ? 'happened' : `happened/${addressOf(bad.event)}`
  const reason = { about: say`${bad.name}`, at }
  const often = say`, ${BadTold.often(bad, vital.counts)}`
  if (asked.includes(at)) return [{ ...reason, ask: null, says: say`${often}. It waits for you.` }]

  const its = felt.find(({ event }) => `happened/${addressOf(event)}` === at)
  const said = [BadTold.became(bad.count, bad.became), its && BadAsk.stands(its)]
  return [
    {
      ...reason,
      ask: its === undefined ? bad.event && BadTold.askAt(bad.event, bad.day) : null,
      says: say`${often}.${said.map((one) => (one ? ` ${one}` : '')).join('')}`,
    },
  ]
}

/** Those that are there as one sentence, or null of none. */
const sentenceOf = (parts: readonly (Wording | null)[]): Wording | null => {
  const there = parts.filter((part) => part !== null)
  return there.length === 0 ? null : say`${capital(Wording.text(listed(there)))}.`
}

/** What runs by the clock is told by when it ran, for that it did not in some hours says nothing. */
const runOf = (
  { vital: { counts, lately: last24 } }: News['pulse'],
  last: number | null,
  clock: Clock,
): VitalTold | null => {
  if (last === null || typeof counts === 'string' || counts.called !== null) return null
  // What ran more than once in a day does not run by the clock.
  if (!VitalWords.isOne(counts.group) || Number(last24?.now) > 1) return null
  const [time = '', day = 'today'] = clock.moment(last).split(', ').toReversed()
  return {
    is: 'time',
    count: time,
    isAbout: false,
    of: counts.group.toLowerCase(),
    when: day,
    to: null,
    judged: null,
    before: null,
  }
}

/** When the last message came, where nothing else says that all is as it should be. */
const silenceOf = ({ pulse, lastMessage }: News, clock: Clock): Wording | null => {
  if (lastMessage === null) return null
  if (runOf(pulse, lastMessage, clock) === null) {
    return sumOf(pulse.ran) > 0 ? null : Handover.lastCame({ lastMessage }, clock)
  }
  if (!Due.isKnown(pulse.vital)) {
    return say`When it is due is told once it came at about the same time on three days.`
  }
  const due = Due.at(pulse.vital, lastMessage)
  if (due > clock.now) return say`It is due again ${clock.toCome(due)}.`
  const at = clock.moment(due).replace(/^(?=\d\d:)/, 'at ')
  return say`It was due ${at}, and has not come yet.`
}

/** So many errors of what is repaired by now are told, where they are more than the open ones (default). */
const MENDED_TOLD = 10

/**
 * What the columns show and the reasons leave out: more errors than those that are open, and when the
 * last one came, where that is not told of any reason.
 */
const inAllOf = ({ pulse }: News, last: string | null): Wording | null => {
  const [open, mended] = [sumOf(pulse.errors), sumOf(pulse.mended)]
  if (last === null && mended < Math.max(MENDED_TOLD, open)) return null
  const told = ErrorsTold.of({ open, mended, last })
  // Those that are open are told before it, by how many of them each problem had.
  return open === 0 ? say`${told}.` : say`In all ${told}.`
}

const allOf = (sentences: readonly (Wording | null)[]): Wording | null => {
  const all = Wording.after(sentences)
  return all.length === 0 ? null : all
}

/** Less than this share more or less is as much as before, to anybody who only looks. */
const ALIKE = 0.05

/** What was before it, and whether that is more or less by more than chance brings. */
const besideBefore = (
  now: number,
  was: number | null,
  more: Vital['more'],
): Pick<VitalTold, 'to' | 'judged' | 'before'> => {
  if (was === null) return { to: null, judged: null, before: null }
  const isTold = now > 0 && was > 0 && HowMuch.of(now, was) !== null
  const to = !isTold || Math.abs(now / was - 1) < ALIKE ? null : now > was ? 'up' : 'down'
  return { to, judged: HowMuch.judged(to, more), before: `the day before ${Count.inDigits(was)}` }
}

const vitalOf = ({ counts, each, lately: last24, more: isMore }: Vital): VitalTold | null => {
  const [one, more] = VitalWords.namesOf(counts)
  const toldOf = (count: number, when: string, isAbout: boolean) => ({
    is: 'count' as const,
    count: Count.inDigits(count),
    isAbout,
    of: count === 1 ? one : more,
    when,
  })
  if (last24 !== null) {
    const { now, before, isWorkedOut } = last24
    return { ...toldOf(now, 'in 24 hours', isWorkedOut), ...besideBefore(now, before, isMore) }
  }

  const [month = null, last = null] = each.toReversed()
  return month === null
    ? null
    : {
        ...toldOf(month, 'this month', true),
        to: null,
        judged: null,
        before: last === null ? null : `last month ${Count.inDigits(last)}`,
      }
}

/** In how many hours there was any. */
const hoursWith = (each: readonly number[]): number => each.filter((count) => count > 0).length

const beatOf = ({ ran, did, errors, mended }: News['pulse']): Beat => {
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
  // How often a server was asked says less than what it did, and stands beside no number.
  return { ran: did ?? ran, errors, mended, isPlain, says: say`${capital(Wording.text(says))}.` }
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
  'quiet again': { one: 'is quiet again', many: 'are quiet again' },
  late: { one: 'is late', many: 'are late' },
  silent: { one: 'is silent', many: 'are silent' },
  'in repair': { one: 'is in repair', many: 'are in repair' },
  'being renewed': { one: 'is being renewed', many: 'are being renewed' },
  new: { one: 'is new', many: 'are new' },
} as const

/** Of a project that told nothing. */
const unseen = (project: string, health: Health, says: Wording): Lane => ({
  project,
  health,
  word: WORDS[health],
  reasons: [],
  says,
  saysInShort: null,
  each: Infinity,
  vital: null,
  beat: null,
})

/** So many reasons are told of a project among others. */
const MOST_REASONS = 2

export const Lane = {
  /** As it stands among other projects: where there are more reasons the first one, and how many more there are. */
  inShort: (lane: Lane): Lane => {
    const [first, ...others] = lane.reasons
    if (first === undefined || lane.reasons.length <= MOST_REASONS) return lane
    const more: Reason = {
      about: say`${capital(Count.inWords(others.length))} more`,
      at: null,
      ask: null,
      says: say` on its page.`,
    }
    return { ...lane, reasons: [first, more], says: lane.saysInShort ?? lane.says }
  },

  /** What became of a problem, or who has it, with its own space before it. */
  after: afterOf,

  /** Of a project whose new version is being put in place, which says nothing of how it is. */
  renewed: (project: string): Lane =>
    unseen(
      project,
      'being renewed',
      say`Its new version is being put in place, which takes some seconds.`,
    ),

  /** Of what the page asks about beside it, by its address, only that is said. */
  of: (project: string, news: News | null, clock: Clock, asked: readonly string[] = []): Lane => {
    if (news === null) return unseen(project, 'no answer', say`Nothing of it is counted here.`)
    if (FirstMessage.isAwaited(news) && sumOf(news.pulse.ran) === 0)
      return unseen(project, 'new', FirstMessage.checked(news, clock))

    const hurting = hurtingIn(news)
    const health = healthOf(news, hurting, clock)
    const [worst] = hurting
    const each = worst === undefined ? Infinity : Harm.each(worst)
    const [felt] = news.pulse.felt
    const [problems, bad] = [problemsIn(hurting, asked), badIn(news, asked)]
    // The columns end with the last error, so that is told where the first reason is an older one.
    const last = worst === undefined ? null : Harm.lastOfAll(hurting)
    const unsaid = last === null || last === Harm.lastOfAll(hurting.slice(0, 1)) ? null : last
    const isSaid = problems.length > 1
    // What agents do stands on the page as well, and is left out beside something that hurts.
    const saysWith = (since: string | null) =>
      allOf([
        inAllOf(news, since),
        ...(worst === undefined ? [silenceOf(news, clock), workOf(news)] : []),
      ])
    return {
      project,
      health,
      word: WORDS[health],
      reasons: [
        ...(Number(news.pulse.bad?.among) < each ? [...bad, ...problems] : [...problems, ...bad]),
        ...(news.measured !== null && health === 'over budget' ? slowIn(news.measured, clock) : []),
        ...unusualIn(news),
      ],
      says: saysWith(isSaid ? null : unsaid),
      saysInShort: isSaid ? saysWith(unsaid) : null,
      each: Math.min(each, felt?.among ?? Infinity),
      vital: runOf(news.pulse, news.lastMessage, clock) ?? vitalOf(news.pulse.vital),
      beat: beatOf(news.pulse),
    }
  },

  /** How much of it there is, in words, as in `about 60 visitors in 24 hours, the day before 41`. */
  much: (vital: VitalTold): string => {
    const { count, isAbout, of, when, before, judged } = vital
    if (vital.is === 'time') return `${of} at ${count}, ${when}`
    return `${isAbout ? 'about ' : ''}${count} ${of} ${when}${judged === null ? '' : `, ${judged}`}${before === null ? '' : `, ${before}`}`
  },

  /** All that is said of it, for where nothing leads on. */
  why: ({ reasons, says }: Lane): Wording =>
    Wording.after([...reasons.map(({ about, says: more }) => say`${about}${more}`), says]),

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
    if (worst === undefined) return say`All is well.`
    // What its makers call bad is no error, and yet nobody calls that well.
    if (worst.health === 'well') {
      return worst.reasons.length > 0 ? say`No project fails.` : say`All is well.`
    }
    if (worst.health === 'over budget') return say`No project fails.`

    const alike = lanes.filter(({ health }) => health === worst.health)
    const { one, many } = TOGETHER[worst.health]
    return say`${listOf(alike.map(({ project }) => project))} ${alike.length === 1 ? one : many}.`
  },
} as const
