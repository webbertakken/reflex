import type { ChangedTogether } from './changed-together.ts'
import { Count } from './count.ts'
import { capital, Handover } from './handover.ts'
import type { Changed, Happenings } from './happenings.ts'
import { Harm } from './harm.ts'
import { HeldAgainst } from './held-against.ts'
import { HowMuch } from './how-much.ts'
import { InRuns } from './in-runs.ts'
import { kindsTogether, type Together } from './kinds-together.ts'
import { Lane } from './lane.ts'
import { MadeOf } from './made-of.ts'
import type { Stretch } from './stretch.ts'
import { VitalSaid } from './vital-said.ts'
import { say, Wording } from './wording.ts'

/** How something came to be told. A count alone is no news, however often a good thing came. */
export type Came = 'changed' | 'went wrong'

/** Something of these hours or days that somebody would tell another. */
export type Story = Changed & {
  readonly came: Came
  /** The addresses of all that it is made of. */
  readonly events: readonly string[]
  /** The problem that it is, of which its address is the number, or null of what the project told by itself. */
  readonly problem: number | null
  /** What matters most of what is known, for where it has one line: what became of it, or how it stands beside before. */
  readonly brief: Wording
  /** When it began or most of it came, without how it stands beside the time before. */
  readonly when: Wording
  /** Whether it stands under what went wrong: it broke, or its makers call it bad. */
  readonly isWrong: boolean
  /** One in so many meets it, of what the project is there for or of the runs in which a problem can come. */
  readonly among: number
}

/** So often it has to have come before it is told by itself. */
const FEWEST = 10

/** So many that went wrong are told. */
const MOST = 6

/** Where nobody knows of how many it is one, it stands behind what is known to hit one in a hundred. */
const UNKNOWN = Harm.MANY + 1

/** What was only late got done after all, so it stands behind both, however many it was. */
const LATE = UNKNOWN + 1

/** What hits one in so many is told however usual it is (default). */
const FELT = 20

/** An hour that brought hardly more than the others is not the busiest one to anybody. */
const BUSIER = 1.25

/** With fewer hours than these before and after it no hour stands out. */
const FEWEST_HOURS = 6

type Peak = { readonly ago: number; readonly count: number }

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** The column in which most of it came, or null where there are too few to tell one from another. */
const peakOf = (each: readonly number[]): Peak | null => {
  if (each.length < FEWEST_HOURS) return null
  const count = Math.max(...each)
  return { ago: each.length - 1 - each.lastIndexOf(count), count }
}

/** How often it comes in one column when that is no busier than the others. */
const usualOf = (each: readonly number[]): number => sumOf(each) / Math.max(1, each.length)

const kindOf = (event: string): string | undefined => event.split('/')[0]

/** One in so many of what the project is there for, where it is of the same kind as that. */
const amongIn = (its: Happenings) => {
  const vital = VitalSaid.of(its)
  const kinds = new Set(VitalSaid.eventsOf(its).map(kindOf))
  return (events: readonly string[], now: number): number =>
    vital !== null && now > 0 && events.every((event) => kinds.has(kindOf(event)))
      ? vital.now / now
      : UNKNOWN
}

const plainly = {
  swings: 0,
  means: null,
  since: say``,
  before: null,
  problems: [],
  releases: [],
  ask: null,
  became: null,
} as const

/** What came of its repair, or who has it. */
const afterOf = (problem: Parameters<typeof Lane.after>[0]): string =>
  problem.standing.state === 'back'
    ? ` ${Count.of(problem.standing.came, 'error')} came after its repair, so that did not hold.`
    : Lane.after(problem)

/** The problems that nobody mended yet, by what they did to whoever uses the project. */
const problemsOf = ({ erred, line, stretch, project }: Happenings): readonly Story[] =>
  erred.flatMap(({ open, came, now, number }) => {
    if (open === null) return []
    const each = line(came)
    const { what, errors } = Harm.told(open)
    // In 24 hours it says the same as every other page, and else how many came in these days.
    const isFelt = Harm.felt(open) !== null
    const share = isFelt ? null : InRuns.of(open)
    const many = say`${Count.of(now, 'error')} ${stretch.within}${share === null ? '' : `, ${share.within}`}.`
    const after = afterOf(open)
    const began = Wording.after([
      stretch.span === 1 ? errors : many,
      after === '' ? null : say`${after.trim()}`,
    ])
    return [
      {
        ...plainly,
        project,
        came: 'went wrong',
        verdict: 'worse',
        isWrong: true,
        problem: number,
        at: String(number),
        events: [],
        name: `problem ${number}`,
        says: what,
        // What it is called stands below what somebody could not do.
        means: isFelt ? Wording.text(Handover.heading(open)) : null,
        counts: { ...HeldAgainst.alone(now), says: Count.of(now, 'error') },
        among: Harm.each(open),
        began,
        brief: began,
        when: began,
        each,
        beganAgo: each.length - 1,
      },
    ]
  })

/** What its makers call bad, each with how often it came and what became of it. */
const badOf = (its: Happenings): readonly Story[] => {
  const amongOf = amongIn(its)
  const { stretch } = its

  /** As in `71 of them came from 14:00 to 15:00.`, or null when no hour or day stands out. */
  const whenOf = (each: readonly number[], many: number): Wording | null => {
    const peak = peakOf(each)
    if (peak === null || peak.count < FEWEST / 2 || peak.count < 2 * usualOf(each)) return null
    const when = stretch.isByHour ? stretch.during(peak.ago) : stretch.at(peak.ago)
    const out = its.versionsAround(peak.ago)
    const part = peak.count === many ? 'All' : Count.inDigits(peak.count)
    return say`${part} of them came ${when}${out === null ? '' : say`, around the time that ${out} came out`}.`
  }

  const storyOf = (one: Together): Story => {
    const { first } = one
    const counts = its.counted(one.course)
    const { now, was } = counts
    const each = stretch.each(one.course)
    const kinds = MadeOf.of(
      one.name,
      one.kinds.map(({ event, is, course }) => ({
        event,
        name: is.name,
        count: its.counted(course).now,
      })),
    )
    const group = its.groups.find(({ events }) => events.includes(first.at))
    const isTogether = one.kinds.length > 1
    const madeOf = isTogether && kinds !== null ? say`${MadeOf.says(kinds)}.` : null
    const when = whenOf(each, now)
    const told = its.told(first, peakOf(each)?.ago ?? 0)
    const became = its.becameOf(one.name, now)
    const partly = counts.partly === null ? null : say`${counts.partly}`
    return {
      ...told,
      at: isTogether ? encodeURIComponent(String(group?.name)) : first.at,
      events: one.kinds.map(({ at }) => at),
      name: one.name,
      means: one.means,
      counts,
      each,
      before: null,
      became,
      came: 'went wrong',
      verdict: 'worse',
      isWrong: true,
      problem: null,
      among: one.isLate
        ? LATE
        : amongOf(
            one.kinds.map(({ at }) => at),
            now,
          ),
      beganAgo: each.length - 1,
      says: say`${capital(one.name)}, ${Count.times(now)}${was === null ? '' : HowMuch.beside(now, was, stretch.than)}.`,
      began: Wording.after([when, partly, madeOf]),
      when: Wording.after([when, madeOf]),
      brief: became === null ? (partly ?? madeOf ?? when ?? say``) : say`${became}`,
      since: say``,
    }
  }

  return kindsTogether(
    its,
    its.bySelf.filter(({ is }) => is.more === 'bad'),
  )
    .filter(({ course }) => its.counted(course).now >= FEWEST)
    .map(storyOf)
}

/** What changed beyond its usual swing, the kinds of one thing as that. */
const changedOf = (its: Happenings): readonly Story[] => {
  const amongOf = amongIn(its)
  const bad = new Set(its.bySelf.filter(({ is }) => is.more === 'bad').map(({ at }) => at))
  // How much there was of what the project is there for, the page says by itself.
  const ofVital = new Set(VitalSaid.eventsOf(its)).difference(bad)
  const storyOf = ({ at, kinds, madeOf, ...one }: ChangedTogether): Story => {
    const events = at === null ? kinds : [at]
    const group = its.groups.find((other) => events.some((event) => other.events.includes(event)))
    const { says } = one.counts
    return {
      ...one,
      brief: say`${says}, ${one.since}.`,
      when: one.began,
      at: at ?? encodeURIComponent(String(group?.name)),
      events,
      began: Wording.after([
        one.began,
        one.counts.partly === null ? null : say`${one.counts.partly}`,
        madeOf === null ? null : say`${madeOf}.`,
      ]),
      came: 'changed',
      isWrong: one.verdict === 'worse' && events.some((event) => bad.has(event)),
      problem: null,
      among: amongOf(events, one.counts.now),
    }
  }
  return its.changedTogether
    .map(storyOf)
    .filter(({ events }) => !events.some((event) => ofVital.has(event)))
}

const share = (one: Story, other: Story): boolean =>
  one.events.some((event) => other.events.includes(event))

/** One or two errors are told, and are not what a day is about (default). */
const SOME = 3

const isOnce = ({ problem, counts }: Story): boolean => problem !== null && counts.now < SOME

/** What went wrong as often as the time before is no news, unless many meet it. */
const isAsEver = ({ came, counts }: Story): boolean => came === 'went wrong' && counts.was !== null

/** What hits the most of them comes first, and of what is alike the problem, and then what came more often. */
const byHarm = (one: Story, other: Story): number =>
  Number(isOnce(one)) - Number(isOnce(other)) ||
  one.among - other.among ||
  Number(one.problem === null) - Number(other.problem === null) ||
  other.counts.now - one.counts.now

export const Stories = {
  /** What anybody would want to know first: what broke or went wrong, or got worse or better. */
  isNews: (one: Story): boolean =>
    one.verdict !== 'neither' && !isOnce(one) && (!isAsEver(one) || one.among <= FELT),

  /** As in `Busiest yesterday from 18:00 to 19:00, with 9.`, or null where no hour or day is known to be. */
  busiest: (stretch: Stretch, each: readonly number[]): Wording | null => {
    const peak = peakOf(each)
    if (peak === null || peak.count < FEWEST / 2 || peak.count < BUSIER * usualOf(each)) return null
    const when = stretch.isByHour ? stretch.during(peak.ago) : stretch.at(peak.ago)
    return say`Busiest ${when}, with ${Count.inDigits(peak.count)}.`
  },

  /**
   * What there is to tell, the worst first: what broke and what its makers call bad, by how many of
   * them met it, and then what else changed.
   */
  of: (its: Happenings): readonly Story[] => {
    if (its.stretch.span === 365) return []
    const changed = changedOf(its)
    // What got worse is told as that. What got better is still told as wrong while many meet it.
    const bad = badOf(its).filter((one) => {
      const [same] = changed.filter((other) => share(one, other))
      return same === undefined || (same.verdict === 'better' && one.among <= FELT)
    })
    const others = changed.filter((one) => !bad.some((other) => share(one, other)))
    return [
      ...[...problemsOf(its), ...bad, ...others.filter(({ isWrong }) => isWrong)]
        .toSorted(byHarm)
        .slice(0, MOST),
      ...others.filter(({ isWrong }) => !isWrong),
    ]
  },
} as const
