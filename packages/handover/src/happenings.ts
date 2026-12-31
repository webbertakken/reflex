import { Change, Course, Day, type Compared, ProjectEvent } from '@reflex/counting'
import type { EventByDay, HappenedThere } from '@reflex/ledger'
import { BLANK, Called, type CalledEvent, type CalledGroup } from '@reflex/messages'
import { Version } from '@reflex/problems'
import { BadTold } from './bad-told.ts'
import { ByFew } from './by-few.ts'
import { ChangedTogether } from './changed-together.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Counting, type InSpan } from './counting.ts'
import { Courses } from './courses.ts'
import { EachDid } from './each-did.ts'
import { capital, Handover } from './handover.ts'
import { HeldAgainst, type SideBySide } from './held-against.ts'
import { HowMuch } from './how-much.ts'
import { kindsOf } from './kinds.ts'
import { inWords } from './made-of.ts'
import { PageName } from './page-name.ts'
import { Releases, type Release } from './releases.ts'
import { Share } from './share.ts'
import { Stretch, type DaysOfPage } from './stretch.ts'
import { throughOf } from './through.ts'
import { Timings, type TimingThere } from './timings.ts'
import { say, type Wording } from './wording.ts'

export type { Counting, InSpan } from './counting.ts'
export type { Release } from './releases.ts'
export type { DaysOfPage } from './stretch.ts'
export type { HeldAgainst, SideBySide } from './held-against.ts'

const YEAR = 365

export const SPANS = [
  [1, '24 hours'],
  [7, '7 days'],
  [30, '30 days'],
  [YEAR, 'A year'],
] as const satisfies readonly (readonly [DaysOfPage, string])[]

const WHO = [
  ['person', 'People'],
  ['agent', 'Agents'],
  ['pipeline', 'Automatic'],
] as const

/** What more or less of something is, by what its makers say. */
export type Verdict = 'worse' | 'better' | 'neither'

/** How much of it one of those who do things did. */
export type Doer = {
  readonly doer: (typeof WHO)[number][0]
  readonly name: string
  readonly now: number
  /** How much of all of it, as in `84 %`. */
  readonly share: string
}

/** What came under one name. */
export type NamedCount = HeldAgainst & {
  readonly project: string
  readonly name: string
  /** The address of an event behind that of the page, or null of several together. */
  readonly at: string | null
  /** Where the page of a site is that it tells of, or null of anything else. */
  readonly path: string | null
  /** What came of it, when it changed. */
  readonly verdict: Verdict | null
  /** How often it came in each of the last hours, days or weeks. */
  readonly each: readonly number[]
}

export type Changed = {
  readonly project: string
  readonly verdict: Verdict
  /** How many times its usual swing it went. */
  readonly swings: number
  readonly at: string
  readonly name: string
  /** As in `The receiver was asleep, 4.5 times as often.` */
  readonly says: Wording
  readonly means: string | null
  readonly counts: HeldAgainst
  readonly began: Wording
  /** The same in short, as in `since 2.8.0`. */
  readonly since: Wording
  /** How often it came in each of the last hours, days or weeks, and how long ago that began among those. */
  readonly each: readonly number[]
  /** The same hours of the day before, or null where nothing stands beside each. */
  readonly before: readonly number[] | null
  readonly beganAgo: number
  /** The problems that began then as well, the first one first. */
  readonly problems: readonly BeganThen[]
  /** What came out in its project on those days. */
  readonly releases: readonly Release[]
  /** The fact of that day, behind the project: there somebody can ask why. */
  readonly ask: string | null
  /** What became of it, as in `All but 2 of them went on by themselves.`, or null where nobody says so. */
  readonly became: string | null
}

/** The same with the two counts by which it changed, for nothing changed that has none to stand beside. */
export type ChangedBeside = Changed & { readonly beside: SideBySide }

/** The number of steps that follow on each other is how many came to the last of them. */
export type HappenedGroup = HeldAgainst & {
  readonly name: string
  readonly means: string | null
  /** The addresses of all events in it. */
  readonly events: readonly string[]
  /** The addresses of those that its number counts. */
  readonly total: readonly string[]
  /** Which of its names the number counts, or null when that is all of them. */
  readonly counts: readonly string[] | null
  /** Those of which something came, in the order of their makers. */
  readonly holds: readonly NamedCount[]
  /** What the makers call one of what its number counts, and many, or null when they do not say. */
  readonly called: CalledGroup['called']
  /** What more of its number is, where its makers say the same of all that it counts. What is bad stands under what went wrong. */
  readonly more: CalledEvent['more']
  /** What one or two did over and over, which nothing here counts, or null without any. */
  readonly byFew: string | null
  /** Whether it is of what visits saw, which has its own way to be told. */
  readonly isSeen: boolean
  /** Those of them that its number is made of, or the kinds of the only one. */
  readonly counted: readonly NamedCount[]
  /** The names of others that came in the year, and not in this span. */
  readonly silent: readonly string[]
  /** What came of each of its events that changed, the worst first. */
  readonly changed: readonly Verdict[]
  readonly each: readonly number[]
  /** Whether nothing came of it in this span, nor of its number in the one before it. */
  readonly isQuiet: boolean
  /** All of its names in their order, where each follows on the one before it, or null. */
  readonly steps: readonly NamedCount[] | null
}

/** A problem that began on the day of a change. Nobody knows whether it belongs to that. */
export type BeganThen = { readonly number: number; readonly says: Wording }

/** What stands above every page of what happens. */
export type HappenedHead = {
  readonly project: string
  readonly span: DaysOfPage
  /** What the first and the last of its hours, days or weeks are called. */
  readonly ends: readonly [from: string, to: string]
  readonly says: Wording
  readonly below: Wording
  readonly until: Wording
  readonly times: readonly InSpan[]
}

const ORDER: readonly Verdict[] = ['worse', 'better', 'neither']

/** An event of the last year, and all that is said of it. */
export type OneThere = {
  readonly event: ProjectEvent
  readonly at: string
  readonly by: EventByDay['by']
  readonly course: Course
  readonly compared: Compared
  readonly is: CalledEvent
  /** Whether it stands for all of its kinds, so that nobody can ask why by itself. */
  readonly isWhole: boolean
}

export type GroupThere = HappenedGroup & { readonly course: Course }

/** Where an event is, behind the page of what happens. */
export const addressOf = (event: ProjectEvent): string =>
  event.map((word) => encodeURIComponent(String(word))).join('/')

const verdictOf = (more: CalledEvent['more'], { now, was }: Compared): Verdict => {
  if (more === null) return 'neither'
  return now > was === (more === 'good') ? 'better' : 'worse'
}

/** Nobody knows a version by its commit, so within a sentence it is one that came out. */
const IS_COMMIT = /^[\da-f]{40}$/

const saidOf = ({ name }: Version): Wording =>
  IS_COMMIT.test(name) ? say`a new version` : [{ is: 'version', text: name }]

const TURNS = ['worse', 'better', null] as const

const inTurn = ({ told }: TimingThere): number => TURNS.indexOf(told.verdict)

const isQuiet = ({ now, was }: HeldAgainst): boolean => now === 0 && !was

const byCount = (one: HeldAgainst, other: HeldAgainst): number => other.now - one.now

/** What got worse, then what got better, then the rest, each as they stood. */
const inOrder = <One extends Pick<Changed, 'verdict'>>(changed: readonly One[]): readonly One[] =>
  ORDER.flatMap((verdict) => changed.filter((one) => one.verdict === verdict))

/** How many came to the last step, beside those at the first. */
const throughSteps = (last: HeldAgainst, steps: readonly HeldAgainst[]): HeldAgainst => {
  const now = throughOf(steps.map((step) => step.now))
  if (last.was === null) return { ...last, says: now }
  const [was, how] = [
    throughOf(steps.map((step) => Number(step.was))),
    HowMuch.of(last.now, last.was),
  ]
  return { ...last, says: `${now}, was ${was}${how === null ? '' : `, ${how}`}` }
}

/** All that is said of what happens in a project in these days, for whichever page tells it. */
export const Happenings = {
  of: (
    project: string,
    {
      daily,
      names,
      versions,
      began,
      hoursKeptSince,
      problems,
      counts: whatCounts,
      people: whoCame,
      errors,
      erred,
    }: HappenedThere,
    span: DaysOfPage,
    clock: Clock,
  ) => {
    const called = Called.by(names)
    const stretch = Stretch.of(began, span, clock, hoursKeptSince)
    const { isEarly, isByHour, each: inLine } = stretch
    const today = Day.of(new Date(clock.now))
    const firstDay = Day.of(new Date(began ?? clock.now))

    /** A longer time than the first that holds all there ever was would only say the same again. */
    const spans = SPANS.filter(([,], nth) => today - firstDay >= (SPANS[nth - 1]?.[0] ?? 0)).map(
      ([days, name]) => [days, stretch.nameOf(days) ?? name] as const,
    )

    const counting = Counting.by(stretch, spans)
    const { counted } = counting

    const [partCalled, pageCalled] = [PageName.by(names), PageName.alone(names)]
    const kindCalled = PageName.ofKind(names)
    /** Its name, for which the words of a page do where nobody gave one. */
    const isCalled = (event: ProjectEvent): CalledEvent => {
      const { name, ...rest } = called.event(event)
      // A kind that a program writes as one word stands in a name as people write it.
      const kind = event[2] ?? ''
      const isKind = kind !== '' && name.endsWith(kind) && name !== event.join(' ')
      const is = { ...rest, name: isKind ? name.slice(0, -kind.length) + inWords(kind) : name }
      const [seen, path] = [ProjectEvent.visited(event), event[2]]
      return is.name === event.join(' ') && seen !== null && path !== undefined
        ? { ...is, name: seen === 'page' ? pageCalled(path) : partCalled(seen, path) }
        : is
    }

    /** Where agents do the work as well, nobody has to come for it. */
    const came = typeof whatCounts === 'string' ? (whoCame?.course ?? null) : null
    const comparedOf = (course: Course, by: OneThere['by']): Compared => ({
      ...stretch.compared(course, span),
      each: EachDid.of(by, came, span),
    })

    const all: readonly OneThere[] = Courses.of(daily).map(({ event, by, course }) => {
      const compared = comparedOf(course, by)
      const is = isCalled(event)
      return { event, at: addressOf(event), by, course, compared, is, isWhole: false }
    })

    const lateAt = new Set(all.filter(({ event }) => called.isLate(event)).map(({ at }) => at))

    /** Those that say something by themselves, unlike a range of a timing. */
    const bySelf = all.filter(({ event }) => !called.isOfTiming(event))

    /** All kinds of something as one event, or null where nobody named that as a whole. */
    const wholeOf = (at: string): OneThere | null => {
      const isNamed = names.names.some(
        ({ name, events: [event, ...others] }) =>
          event !== undefined &&
          others.length === 0 &&
          addressOf(event) === at &&
          !name.includes(BLANK),
      )
      const kinds = bySelf.filter((one) => one.at === at || one.at.startsWith(`${at}/`))
      const [first] = kinds
      if (!isNamed || first === undefined || kinds.every(({ event }) => event.length === 2)) {
        return null
      }
      const [category, action] = first.event
      const course = Course.together(kinds.map((one) => one.course))
      const of = (doer: keyof OneThere['by']) => Course.sum(kinds.map(({ by }) => by[doer]))
      const by = { person: of('person'), pipeline: of('pipeline'), agent: of('agent') }
      return {
        event: [category, action],
        at,
        by,
        course,
        compared: comparedOf(course, by),
        is: called.event([category, action]),
        isWhole: true,
      }
    }

    const HOUR = 3_600_000

    /** What came out by the time at which the column of so long ago began. */
    const outAt = (ago: number) => {
      const from = stretch.begins(ago)
      return isByHour
        ? versions.filter(({ cameOut }) => cameOut >= from - HOUR && cameOut < from + HOUR)
        : Version.outBy(from, versions)
    }

    const beginning = (ago: number): Pick<Changed, 'began' | 'since'> => {
      const [when, since] = [stretch.at(ago), stretch.since(ago)]
      const out = outAt(ago)
      const [only] = out
      if (only === undefined) {
        return {
          began: say`It began ${when}. No version came out then.`,
          since: say`${since}`,
        }
      }
      if (out.length > 1) {
        const many = Count.of(out.length, 'version')
        return { began: say`It began ${when}, when ${many} came out.`, since: say`${since}` }
      }
      const version = saidOf(only)
      return {
        began: say`It began ${when}, ${isByHour ? 'around the time that' : 'when'} ${version} came out.`,
        since: IS_COMMIT.test(only.name) ? say`${since}` : say`since ${version}`,
      }
    }

    /** In which of the last hours or days something came out, the first one first. */
    const releases = Releases.of(versions, stretch, inLine(Course.sum([])).length)

    /** Where somebody can ask why, or null of a day before the project began. */
    const askAt = ({ event, isWhole }: OneThere, daysAgo: number): string | null =>
      isWhole || today - daysAgo < firstDay ? null : BadTold.askAt(event, today - daysAgo)

    /** By the hour that is the day, of these two, on which more of it came. */
    const askLately = (one: OneThere): string | null => {
      const { days } = one.course
      return askAt(one, Number(days.at(-2)) > Number(days.at(-1)) ? 1 : 0)
    }

    /** On the day on which it came last, or null of what did not. */
    const askOfLast = (one: OneThere): string | null => {
      const { course } = one
      if (isByHour && counted(course).now > 0) return askLately(one)
      const nth = course.days.findLastIndex((count) => count > 0)
      return nth < 0 ? null : askAt(one, course.days.length - 1 - nth)
    }

    /** What became of what has this name. */
    const becameOf = (name: string, now: number): string | null => {
      const after = called.after(name)
      if (after === null) return null
      const those = all.filter(({ event }) => after.isIt(event)).map(({ course }) => course)
      return BadTold.became(now, { ...after, count: counted(Course.together(those)).now })
    }

    const ofOthers = Change.swingOfOthers(bySelf.map(({ compared }) => compared))

    /** All that is told of one event, of which something is to be said that began so long ago. */
    const told = (one: OneThere, beganAgo: number) => {
      const { at, course, compared, is } = one
      const counts = counted(course)
      const from = stretch.begins(beganAgo)
      const daysAgo = today - Day.of(new Date(from))
      return {
        project,
        swings: Change.swings(compared, ofOthers),
        at,
        name: is.name,
        means: is.means,
        counts,
        each: inLine(course),
        before: stretch.before(course),
        beganAgo,
        problems: problems
          .filter(({ first }) =>
            isByHour
              ? first >= from - HOUR && first < from + HOUR
              : stretch.agoOf(first) === beganAgo,
          )
          .map((problem) => ({ number: problem.number, says: Handover.heading(problem) })),
        releases,
        ask: isByHour ? askLately(one) : askAt(one, daysAgo),
        became: becameOf(is.name, counts.now),
      }
    }
    const changedOf = (one: OneThere): ChangedBeside => {
      const { compared, course, is } = one
      const how = HowMuch.of(compared.now, compared.was)
      const beganAgo = stretch.beganAgo(course)
      const { counts, ...its } = told(one, beganAgo)
      return {
        ...its,
        counts,
        beside: HeldAgainst.sideBySide(compared, isByHour ? stretch.partly(course) : null),
        verdict: verdictOf(is.more, compared),
        says: say`${capital(is.name)}${how === null ? `: ${counts.says}` : `, ${how}`}.`,
        ...beginning(beganAgo),
      }
    }
    /** What has other kinds than before is held against that time by all of them. */
    const wholes = [...Map.groupBy(bySelf, ({ event }) => addressOf([event[0], event[1]]))].flatMap(
      ([at, kinds]) =>
        kinds.every(({ course, compared }) => course.kindOf !== undefined && compared.isNew)
          ? (wholeOf(at) ?? [])
          : [],
    )
    const furthest = isEarly(span)
      ? []
      : Change.among([...bySelf, ...wholes], ({ compared }) => compared).map(changedOf)
    const changed = inOrder(furthest)

    const togetherAt = (at: string): ChangedBeside | null => {
      const whole = wholeOf(at)
      return whole === null || whole.compared.isNew ? null : changedOf(whole)
    }
    const verdicts = new Map(changed.map(({ at, verdict }) => [at, verdict]))

    const named = (name: string, events: readonly OneThere[]): NamedCount => {
      const [first, ...others] = events
      const only = others.length === 0 ? first : undefined
      const course = Course.together(events.map((one) => one.course))
      return {
        project,
        // What nobody named is called as everywhere else.
        name: only?.event.join(' ') === name ? only.is.name : name,
        at: only?.at ?? null,
        path:
          only !== undefined && ProjectEvent.visited(only.event) !== null
            ? (only.event[2] ?? null)
            : null,
        verdict: (only && verdicts.get(only.at)) ?? null,
        each: inLine(course),
        ...counted(course),
      }
    }

    const byEvent = new Map(all.map((one) => [one.at, one]))
    const those = (events: readonly ProjectEvent[]): readonly OneThere[] =>
      events.map((event) => byEvent.get(addressOf(event))).filter((one) => one !== undefined)

    const groupOf = (group: CalledGroup): GroupThere => {
      const { name, means, called: noun, counts, inOrder: isInOrder, isSeen } = group
      const { holds, total, byFew } = ByFew.apart(group, {
        those,
        now: (its) => counted(its).now,
        came,
        kindCalled,
      })
      const inTotal = new Set(total.map(addressOf))
      const itsNames = holds.map((one) => {
        const its = named(one.name, those(one.events))
        // Below its category an event that nobody named needs the rest of its words alone.
        const isOfWords = means === null && its.name.startsWith(`${name} `)
        const said = isOfWords ? { ...its, name: capital(its.name.slice(name.length + 1)) } : its
        return { said, isCounted: one.events.every((event) => inTotal.has(addressOf(event))) }
      })
      const each = itsNames.map(({ said }) => said)
      const events = [...new Set(holds.flatMap((one) => one.events).map(addressOf))]
      const last = isInOrder ? holds.at(-1) : undefined
      const course = Course.together(those(last?.events ?? total).map((one) => one.course))
      const often = last === undefined ? counted(course) : throughSteps(counted(course), each)
      const [only, ...more] = holds.filter(({ events: its }) =>
        its.every((event) => inTotal.has(addressOf(event))),
      )
      // Of a name for several events each has its own word, and those are what the number is made of.
      const kinds =
        only !== undefined &&
        more.length === 0 &&
        (counts === null || those(only.events).length > 1)
          ? kindsOf(only, kindCalled).map((one) => named(one.name, those(one.events)))
          : null
      const inNumber = itsNames.flatMap(({ said, isCounted }) => (isCounted ? [said] : []))
      // A name that is the number itself does not stand among what that is made of.
      const withoutSum = (parts: readonly NamedCount[]) =>
        counts?.length === 1 && parts.length > 1
          ? parts.filter((one) => one.name !== counts[0])
          : parts
      return {
        name,
        means,
        called: noun,
        byFew,
        more: Called.moreOfAll(those(total).map(({ is }) => is.more)),
        isSeen,
        course,
        events,
        total: total.map(addressOf),
        ...often,
        isQuiet:
          last === undefined
            ? isQuiet(often) && each.every(({ now }) => now === 0)
            : each.every(isQuiet),
        counts: last === undefined ? counts : null,
        holds: each.filter((one) => one.now > 0),
        counted: (kinds ?? withoutSum(inNumber)).filter((one) => one.now > 0),

        silent: each.filter((one) => one.now === 0).map((one) => one.name),
        changed: changed.filter(({ at }) => events.includes(at)).map(({ verdict }) => verdict),
        each: inLine(course),
        steps: isInOrder ? each : null,
      }
    }

    const groups = called.groups(all.map(({ event }) => event)).map(groupOf)

    const errorsCame = (): HeldAgainst | null => {
      // Errors are told from the first message on, whether any came or not.
      const its: Course = { ...errors, year: [], of: [] }
      if (span === YEAR || !inLine(its).some((count) => count > 0)) return null
      // On which day an error came is forgotten after 30.
      return isEarly(span) || span === 30
        ? HeldAgainst.alone(stretch.alone(its, span))
        : counted(its)
    }

    return {
      project,

      ...counting,

      told,

      /** The version that came out in the hour or on the day of so long ago, or null of none and of several. */
      versionsAround: (ago: number): Wording | null => {
        const [only, ...others] = outAt(ago)
        return only === undefined || others.length > 0 ? null : saidOf(only)
      },

      all,

      /** The one of these words, or undefined where that did not come. */
      eventNamed: (words: readonly string[]): OneThere | undefined => {
        const one = all.find(({ event }) => event.join('\n') === words.join('\n'))
        const [category = '', action = '', type] = words
        return (type === undefined ? wholeOf(addressOf([category, action])) : null) ?? one
      },
      changed,
      /** The same, with the kinds of one thing told as that. */
      changedTogether: inOrder(ChangedTogether.of(changed, togetherAt)),
      named,
      isEarly: isEarly(span),

      groups: groups.filter(({ events }) => events.length > 0),

      /** Those that their makers named, also when nothing of them came in the last year. */
      groupNamed: (name: string): GroupThere | undefined => groups.find((one) => one.name === name),

      line: inLine,

      /** The times that a page can be about, of which none says the same as a shorter one. */
      spans,

      /** Those of all that say something by themselves. */
      bySelf,

      /** How long each thing takes, what got slower first, then what got faster, then what is furthest from good. */
      timings: (names.timings ?? [])
        .map((timing) =>
          Timings.of(project, timing, {
            span,
            eachBefore: stretch.eachBefore,
            counted,
            line: inLine,
            courseOf: (events) => Course.together(those(events).map((one) => one.course)),
          }),
        )
        .toSorted(
          (one, other) =>
            inTurn(one) - inTurn(other) ||
            other.distance - one.distance ||
            other.told.many - one.told.many,
        ),
      askOfLast,

      /** Those of its kinds that came, the most first. */
      kindsOf: (whole: string): readonly NamedCount[] =>
        bySelf
          .filter(({ at }) => at.startsWith(`${whole}/`))
          .map((one) => ({
            ...named(one.event.join(' '), [one]),
            // Below the name of all of it a kind needs its own word alone.
            name: capital(inWords(String(one.event[2]))),
          }))
          .filter(({ now }) => now > 0)
          .toSorted((one, other) => other.now - one.now),

      becameOf,

      /** Whether all of these got done after all, only later. */
      isLate: (events: readonly string[]): boolean => events.every((at) => lateAt.has(at)),

      /** As in `In the last 7 days, beside the 7 before.` */
      inThese: say`${stretch.inWhole}`,

      /** What the makers call each thing. */
      names: names.names,

      /** What the project is there for, in one number. */
      counts: whatCounts,

      /**
       * Who came to a site, or null where that is not known or nobody ever did. At which hour somebody
       * came was kept from the first one on, so that stands beside the day before earlier than all else.
       */
      people:
        whoCame !== null && Course.inYear(whoCame.course) > 0
          ? {
              ...whoCame,
              // Who comes is counted from the first visit on, whether anybody did or not.
              course: { ...whoCame.course, of: [] },
              counting: Counting.by(Stretch.of(began, span, clock), spans),
            }
          : null,

      /** The problems of which errors came in these hours or days, the most first. */
      erred: erred
        .map((one) => ({ ...one, now: stretch.alone(one.came, span) }))
        .filter(({ now }) => now > 0)
        .toSorted((one, other) => other.now - one.now),

      /** How many errors came, or null when none did lately. */
      errors: errorsCame(),

      /** As in `Whether that is more than usual is known from 12 January on.` */
      canBeCompared:
        span === YEAR
          ? say`A year is held against nothing.`
          : say`Whether that is more than usual is known ${stretch.canBeCompared}.`,

      within: stretch.within,

      until: say`${stretch.until}`,

      /** Who does it may be told otherwise since a moment that nobody wrote down, so it stands beside nothing. */
      who: ({ by, course }: OneThere): readonly Doer[] =>
        WHO.map(([doer, name]) => ({ doer, name, now: stretch.alone(by[doer], span) }))
          .filter(({ now }) => now > 0)
          .map((one) => ({ ...one, share: Share.says(one.now / stretch.alone(course, span)) })),

      releases,
    }
  },

  byCount,
  inOrder,
  isQuiet,
} as const

export type Happenings = ReturnType<typeof Happenings.of>
