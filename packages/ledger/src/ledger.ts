import { Course, Day, type Lately, type Period, ProjectEvent } from '@reflex/counting'
import type { Round } from '@reflex/measuring'
import {
  LeftOut,
  Message,
  SourcesTold,
  Vocabulary,
  Words,
  type EventNames,
  type Message as Told,
  type Place,
} from '@reflex/messages'
import { Version } from '@reflex/problems'
import type { Act } from '@reflex/tasks'
import { AsJson } from './as-json.ts'
import type { AutofixTurn } from './autofix.ts'
import { Batches } from './batches.ts'
import { courseOf } from './course-of-moments.ts'
import { DailyEvents, type EventByDay } from './daily-events.ts'
import { Daybook } from './daybook.ts'
import { EventsFound } from './events-found.ts'
import { Events } from './events.ts'
import { Faces } from './faces.ts'
import type { FactAt, FactOfEvent } from './fact-at.ts'
import { Facts, type FactNow } from './facts.ts'
import { FormerWords } from './former-words.ts'
import { KnownEvents } from './known-events.ts'
import { KnownProblems } from './known-problems.ts'
import { LeftOutLately } from './left-out-lately.ts'
import { Logs, type FaultLookedAt, type FaultSeen } from './logs.ts'
import { MeasuredBriefly } from './measured-briefly.ts'
import { MeasuredTasks, type MeasuredDecision } from './measured-tasks.ts'
import { MessagesTaken, type TooMany } from './messages-taken.ts'
import { MetErrors } from './met-errors.ts'
import { NamesOfEvents, type Named } from './names-of-events.ts'
import {
  News,
  type FoundHere,
  type ProblemInNews,
  type ProblemWhole,
  type ProjectWhole,
} from './news.ts'
import { Notes } from './notes.ts'
import { OneReading } from './one-reading.ts'
import { PeopleCame, type YearTold } from './people-came.ts'
import { ProblemsReported } from './problems-reported.ts'
import { Problems, type ErrorsOfHours, type ProblemBegun } from './problems.ts'
import type { Vital } from './pulse.ts'
import { Repairs, type Acted, type Decision, type Done, type Refused } from './repairs.ts'
import type { ReportLookedAt, ReportsSeen } from './reports-read.ts'
import { Reports, type ReportTaken, type TooManyOfOne } from './reports.ts'
import { Repositories } from './repositories.ts'
import { Rounds, type Taken } from './rounds.ts'
import { Runs, type ByCause, type Heard, type Span } from './runs.ts'
import { Schema, type Updated } from './schema.ts'
import { Spots, type MapOfFile } from './spots.ts'
import { Column, onlyRow, type Sql } from './sql.ts'
import { Untold } from './untold.ts'
import { Users, type Used } from './users.ts'
import { Versions } from './versions.ts'
import { Visitors } from './visitors.ts'
import { Whys } from './whys.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** For how long an error is kept, and a log line unless a setting says more: docs/specs/002-project-scope/scope.md. */
const KEPT_FOR = 30 * 24 * HOUR

/** How many blocks of source maps a hosted Reflex keeps: docs/specs/014-accounts/accounts.md. */
const MOST_BLOCKS = 50_000

const NO_VERSION: Refused = { refused: 'a version is a number like 1.0.4, or a commit' }

type Setting = {
  readonly atHome: boolean
  readonly mostBlocks?: number
  /** For how many milliseconds log lines are kept. */
  readonly linesFor?: number
  /** What picks the messages that are counted for many: a number of at least 0 and less than 1. */
  readonly chance?: () => number
}

/** Whoever writes among the lines says what the makers read, and what later lines are left out as told before. */
const NO_KEY: Refused = { refused: 'logs takes a key of the account' }

/** So many things of a message are counted for the same as none, for that is what a common one holds. */
const IN_ONE = 10

/** For how many messages one counts, for each thing in it is a row or two that is paid for. */
const weightOf = (told: Told, leftOut: number): number => {
  const inErrors = told.errors.reduce((sum, { on }) => sum + 1 + Object.keys(on).length, 0)
  const ofVisitor = told.place === 'browser' ? (told.visitor?.tells.length ?? 0) : 0
  const ofRepository = told.place === 'machine' ? (told.repository?.folders.length ?? 0) : 0
  const things = told.events.length + inErrors + ofVisitor + ofRepository + leftOut
  return Math.max(1, Math.ceil(things / IN_ONE))
}

/** What happens in a project, by the day, and in a year. */
export type WhatHappened = Heard & {
  readonly daily: readonly EventByDay[]
  readonly names: EventNames
  /** The hour of its first event, or null before that. */
  readonly began: number | null
  /** From when on it is known at which hour everything came, or null when it always was. */
  readonly hoursKeptSince: number | null
  /** Every version that came out in those days, the first one first. */
  readonly versions: readonly Version[]
  /** Every problem that began in those days, the first one first. */
  readonly problems: readonly ProblemBegun[]
  /** What the project is there for, in one number: docs/specs/006-counting/pulse.md, "The vital". */
  readonly counts: Vital['counts']
  /** Who came to a site, or null of a project without pages. */
  readonly people: PeopleCame | null
}

/** The same with what went wrong meanwhile and how fast it was, of which the page of a project tells in its own way. */
export type HappenedThere = WhatHappened & {
  /** How many errors came. */
  readonly errors: Lately
  /** The same of each problem of which any came lately, that with the most in all first. */
  readonly erred: readonly ErrorsOfProblem[]
  /** How what is measured stands, or null without any. */
  readonly measured: MeasuredBriefly | null
  /** Whether there is nothing to it but its daybook. */
  readonly hasOnlyNotes: boolean
}

/** When the errors of one problem came, and on which pages it was ever met, the most met first. */
export type ErrorsOfProblem = Omit<ErrorsOfHours, 'hours'> & {
  readonly came: Course
  /** How it is while nobody mended it, or null once it has its repair. */
  readonly open: ProblemInNews | null
}

/** What a project uses of what it may. */
export type Uses = Heard & { readonly messages: MessagesTaken }

export type Counted = {
  readonly counted: true
  /** Whether something of it has to be forgotten one day, for which `sweep` has to be called. */
  readonly toForget: boolean
  /** Whether a repair of it went onto the queue by itself, of which whoever listens has to hear. */
  readonly toTell: boolean
  /** The version of an error that says where it arose, when no source map or no key tells more. */
  readonly unmapped: string | null
  /** Why something of it was left out, for each such thing. */
  readonly leftOut: readonly string[]
}

/** What became of rounds, and whether a repair went onto the queue by itself. */
export type RoundsTaken = { readonly taken: readonly Taken[]; readonly toTell: boolean }

/** What is kept of a project with this vocabulary, since the moment at which that began. */
const keptOf = (
  sql: OneReading,
  {
    atHome,
    chance = Math.random,
    mostBlocks = atHome ? Infinity : MOST_BLOCKS,
    linesFor = KEPT_FOR,
  }: Setting,
  vocabulary: Vocabulary,
  began: number,
) => {
  const messages = MessagesTaken.in(sql, chance)
  const [versions, runs, events] = [
    Versions.in(sql),
    Runs.in(sql),
    Events.in(sql, vocabulary.events),
  ]
  const dailyEvents = DailyEvents.in(sql, vocabulary.events)
  const people = PeopleCame.in(sql, vocabulary)
  const faces = Faces.in(sql)
  const namesOfEvents = NamesOfEvents.in(sql, vocabulary.events, vocabulary.steps)
  const eventsFound = EventsFound.in(sql, vocabulary.events, namesOfEvents.all)
  const [visitors, repositories, users] = [
    Visitors.in(sql),
    Repositories.in(sql, vocabulary.ways),
    Users.in(sql, began),
  ]
  const [problems, repairs] = [Problems.in(sql, vocabulary), Repairs.in(sql, vocabulary)]
  const reports = Reports.in(sql, messages, repairs.find)
  const known = KnownProblems.in(sql, vocabulary, repairs.find)
  const reported = ProblemsReported.in(sql, repairs, known)
  const [batches, rounds] = [Batches.in(sql), Rounds.in(sql)]
  const measuredTasks = MeasuredTasks.in(sql, rounds.judgeOne)
  const [logs, news] = [
    Logs.in(sql, linesFor, known, Whys.in(sql, vocabulary).ofFaults),
    News.in(sql, vocabulary, users, messages, measuredTasks, namesOfEvents, reports),
  ]
  const [spots, metErrors] = [Spots.in(sql), MetErrors.in(sql, vocabulary)]
  const measuredBriefly = MeasuredBriefly.in(sql)
  const untold = Untold.in(sql, vocabulary)
  const facts = Facts.in(sql, vocabulary, users)
  const notes = Daybook.in(sql, messages, vocabulary, repairs)
  const formerWords = FormerWords.in(sql)
  const leftOutLately = LeftOutLately.in(sql)
  const read = Message.reader(vocabulary, { atHome })

  /** Lets all that waits for nobody go to an agent, the problems first, and says whether any went. */
  const sendOpen = (now: number): boolean =>
    [repairs.sendOpen(now), reports.sendOpen(now)].includes(true)

  const count = (
    told: Told,
    now: number,
    hasKey: boolean,
  ): Pick<Counted, 'toTell' | 'unmapped'> => {
    const day = Day.of(new Date(now))
    // A test breaks things on purpose.
    const errors = told.by === 'test' ? [] : metErrors.of(told, now, hasKey)
    const stretch = Math.max(now - (now % HOUR), problems.newest(told.place))

    const isFirstInStretch = versions.hear(told.place, told.version, stretch, now)
    runs.add(told, stretch, now)
    const isOnQueue = errors.map((error) => {
      problems.add(error, told.version, stretch, now)
      const { spot } = error
      if (spot !== null) spots.add({ ...error, spot }, told.version, now)
      const wentByItself = repairs.letGo(error, now)
      repairs.notice(error, told, now)
      return wentByItself
    })
    if (isFirstInStretch) {
      repairs.settle(now)
      reports.release(now)
    }
    // What found no room goes once there is some, and what had stopped once it goes on.
    const wentNow = isFirstInStretch && sendOpen(now)
    // A test is never among what is held against another day.
    if (told.by !== 'test') {
      dailyEvents.note(
        told.events.map((one) => ('times' in one ? one.event : one)),
        now,
      )
    }
    events.add(told.events, told.by, day)
    if (told.place === 'browser' && told.visitor && told.by === 'person') {
      visitors.add(told.visitor)
    }
    if (told.place === 'machine' && told.repository && told.by !== 'test') {
      repositories.add(told.repository, Day.month(day))
    }
    logs.add(told.logs, now, told.code)
    return {
      toTell: wentNow || isOnQueue.includes(true),
      unmapped: errors.some(({ isUnmapped }) => isUnmapped) ? told.version : null,
    }
  }

  const errorsUntil = (now: number): Pick<HappenedThere, 'errors' | 'erred'> => {
    const from = Day.begins(Day.of(new Date(now)) + 1 - Course.days)
    const open = news.open(now)
    const erred = problems.erredSince(from).map(({ hours, ...about }) => ({
      ...about,
      came: courseOf(hours, now),
      open: open(about.number),
    }))
    return { errors: Course.sum(erred.map(({ came }) => came)), erred }
  }

  /** What the page of a project tells of that. */
  const whatHappened = (now: number, year: YearTold = 'in one number'): WhatHappened => ({
    daily: dailyEvents.of(now, year),
    names: namesOfEvents.all(),
    ...runs.heard(),
    began: dailyEvents.began(),
    hoursKeptSince: dailyEvents.hoursKeptSince(now),
    versions: versions.since(now - Course.days * DAY),
    problems: problems.begunSince(now - Course.days * DAY),
    counts: news.counts(),
    people: people.until(now, year),
  })

  return {
    vocabulary,

    /**
     * Adds a message to the counts, or says why it is refused. At most so many come in a month with
     * a key of the account, and as many without one.
     */
    take: (
      text: string,
      now: number,
      most = Infinity,
      hasKey = true,
    ): Counted | Refused | TooMany => {
      const kind = hasKey ? 'with key' : 'without key'
      const full = messages.isFull(kind, most, now)
      if (full !== null) {
        messages.add('refused', kind, now)
        return full
      }
      const reading = read(text, new Date(now))
      if ('refused' in reading) return reading

      const { read: told, leftOut } = reading
      if (!hasKey && (told.logs.length > 0 || told.batch)) return NO_KEY
      if (told.batch && batches.isTaken(told.batch)) {
        return { counted: true, toForget: false, toTell: false, unmapped: null, leftOut: [] }
      }
      const counted = sql.whole(() => {
        messages.add('came', kind, now, weightOf(told, leftOut.length))
        leftOutLately.add(leftOut, told, now)
        if (told.batch) batches.take(told.batch)
        return count(told, now, hasKey)
      })
      const toForget = [told.errors, told.logs, leftOut].some((some) => some.length > 0)
      return { counted: true, toForget, ...counted, leftOut: leftOut.map(LeftOut.why) }
    },

    /**
     * Notes which packed files a version has, each with the digest of its source map, and gives those
     * whose map has to be handed over.
     */
    announceMaps: (
      version: string,
      files: Readonly<Record<string, string>>,
      now: number,
      most = Infinity,
    ): { readonly wanted: readonly string[] } | TooMany => {
      const full = messages.isFull('source maps', most, now)
      if (full !== null) return full

      return sql.whole(() => {
        messages.add('came', 'source maps', now)
        const wanted = spots.announce(version, files, now)
        spots.keepBlocks(mostBlocks)
        return { wanted }
      })
    },

    /** Keeps what tells where the packed code of a site came from. It has to be forgotten one day. */
    keepMap: (
      version: string,
      file: string,
      map: MapOfFile,
      now: number,
      most = Infinity,
    ): { readonly kept: true } | TooMany => {
      const full = messages.isFull('source maps', most, now)
      if (full !== null) return full

      return sql.whole(() => {
        spots.keep(version, file, map, now)
        messages.add('came', 'source maps', now, map.blocks.length)
        spots.keepBlocks(mostBlocks)
        return { kept: true }
      })
    },

    uses: (now: number): Uses => ({
      ...runs.heard(),
      messages: messages.of(now),
    }),

    /** Forgets all that was kept for 30 days, and says when the next has to go, if anything has. */
    sweep: (now: number): number | null => {
      sql.whole(() => {
        problems.forget(now - KEPT_FOR)
        logs.forget(now - linesFor)
        spots.forget(now - KEPT_FOR)
        formerWords.forget(now - KEPT_FOR)
        leftOutLately.forget(now - KEPT_FOR)
        reports.forget(now)
      })
      const oldest = logs.oldest()
      const ends = [problems.oldest(), spots.oldest(), formerWords.oldest(), leftOutLately.oldest()]
        .map((moment) => moment && moment + KEPT_FOR)
        .concat(oldest && oldest + linesFor, reports.nextToGo())
        .filter((moment) => moment !== null)
      return ends.length === 0 ? null : Math.min(...ends)
    },

    /** Takes what the makers say of what writes their lines. */
    tellSources: (text: string): { readonly told: true } | Refused => {
      const reading = SourcesTold.read(text)
      if ('refused' in reading) return reading

      sql.whole(() => {
        logs.sources.tell(reading.read)
      })
      return { told: true }
    },

    /** The log lines, and what they say. A hosted Reflex has none. */
    logs,

    /** All that is known of the problem with this number, or null when there is none. */
    problem: repairs.find,

    /** The same with its hours, its history and what was asked at its facts. */
    whole: (number: number, now: number): ProblemWhole | null => {
      const whole = news.whole(number, now)
      const { changesAt } = namesOfEvents.all()
      return (
        whole && {
          ...whole,
          written: logs.ofProblem(number),
          wrote: reports.about(number),
          notes: notes.about({ is: 'problem', number }),
          ...(changesAt === undefined ? {} : { changesAt }),
        }
      )
    },

    /** What a person decides about a problem. */
    decide: (number: number, decision: Decision, now: number): Done | Refused =>
      sql.whole(() => repairs.decide(number, decision, now)),

    /** What an agent or a person does with the task of a problem. */
    act: (number: number, act: Act, now: number): Acted | Refused =>
      sql.whole(() => reported.act(number, act, now)),

    /** A fact by its address, or null when there is no such fact. A measurement has a page of its own. */
    fact: (fact: FactAt, now: number): FactNow | null =>
      'measurement' in fact ? null : facts.at(fact, now),

    /** One fault, with all that its page tells. */
    fault: (number: number, looked: FaultLookedAt, now: number): FaultSeen | null => {
      const seen = logs.faultSeen(number, looked, now)
      return seen && { ...seen, lookedInto: facts.at({ fault: number, name: 'lines' }, now) }
    },

    /** Lets an agent look into a fault, unless that is a problem, which has a repair. */
    investigate: (number: number, now: number): Done | Refused =>
      sql.whole(
        () => logs.refusalOf(number, now) ?? facts.ask({ fault: number, name: 'lines' }, now),
      ),

    /** Lets an agent find out why a fact is as it is. */
    askWhy: (fact: FactAt, now: number): Done | Refused =>
      sql.whole(() =>
        'measurement' in fact
          ? measuredTasks.decide(fact.measurement, 'why', now)
          : facts.ask(fact, now),
      ),

    /** Lets something bad stay as it is, until it comes twice as often. */
    leave: (fact: FactOfEvent, now: number): Done | Refused =>
      sql.whole(() => facts.leave(fact, now)),

    /** Lets it need a person again, or gives null where nobody left it. */
    askAgain: (fact: FactOfEvent): Done | null => sql.whole(() => facts.askAgain(fact)),

    /** What a person decides about a measurement. */
    decideMeasured: (path: string, decision: MeasuredDecision, now: number): Done | Refused =>
      sql.whole(() => measuredTasks.decide(path, decision, now)),

    /** What an agent or a person does with what was asked at a fact. */
    actOnWhy: (fact: FactAt, act: Act, now: number): Acted | Refused =>
      sql.whole(() => {
        if ('measurement' in fact) return measuredTasks.act(fact.measurement, act, now)
        if (!('fault' in fact) || act.does !== 'done') return facts.act(fact, act, now)
        if (!Version.isName(act.version)) return NO_VERSION

        // A fault has no runs that could prove a repair, so it is over because the agent says so.
        const words = `Repaired in ${act.version}.`
        const outcome = facts.act(fact, { does: 'answer', agent: act.agent, words }, now)
        if ('task' in outcome) logs.choose(fact.fault, 'resolve', now)
        return outcome
      }),

    /** Does this work, in which what several parts of it ask alike is read once. */
    atOnce: sql.atOnce,

    /** Notes which repairs are proven by now. The first message of an hour does so as well. */
    settle: (now: number): void => sql.whole(() => repairs.settle(now)),

    /** All that the first page tells of it, with at most so many problems in each state. */
    news: (since: number, now: number, most: number): News => news.of(since, now, most),

    /** Every task that is open. */
    queue: news.queue,

    /** Every task that waits, and of which nobody who listens was told. */
    untold: untold.all,

    /** Notes that they were told of a task. */
    told: untold.told,

    happened: repairs.happened,

    trusts: repairs.trusts,

    trust: repairs.trust,

    /** Lets each problem go to an agent by itself, or has each wait for a person again. */
    turnAutofix: (turn: AutofixTurn, now: number): Done =>
      sql.whole(() => {
        const done = repairs.turnAutofix(turn, now)
        reports.sendOpen(now)
        return done
      }),

    /** Takes what somebody reported, as their project handed it over. */
    takeReport: (
      text: string,
      now: number,
      most = Infinity,
    ): ReportTaken | Refused | TooMany | TooManyOfOne => reports.take(text, now, most),

    /** What one reporter reads of all that they wrote. The makers choose who answers, or it is the project. */
    reportsOf: (reporter: string, project: string): ReportsSeen =>
      reports.seenBy(reporter, namesOfEvents.all().answersBy ?? faces.now()?.name ?? project),

    /** One report, with all that was said of it. */
    report: (number: number): ReportLookedAt | null => {
      const looked = reports.lookedAt(number)
      return looked && { ...looked, mayGoWith: reported.mayGoWith(looked.report) }
    },

    reports: {
      list: reports.list,
      answer: reports.answer,
      join: reports.join,
      newsFor: reports.newsFor,
      picture: reports.picture,
      star: reports.star,
      act: reports.act,
      decide: reports.decide,
      forgetReporter: reports.forgetReporter,
    },

    /** What agents and people wrote about their work, and what came out meanwhile. */
    notes,

    runs: (place: Place, span: Span): ByCause => runs.during(place, span),

    /** All that the page of the project tells, with at most so many problems in each state. */
    project: (now: number, most: number): ProjectWhole => news.project(now, most),

    /** Every version that came out since then, the first one first. */
    versionsSince: (moment: number): readonly Version[] => versions.since(moment),

    whatHappened,

    /** What the page of what happens tells: docs/specs/004-interface-design/pages.md. */
    happenedThere: (now: number, year?: YearTold): HappenedThere => ({
      ...whatHappened(now, year),
      ...errorsUntil(now),
      measured: measuredBriefly.now(now),
      hasOnlyNotes: Notes.standing(sql, vocabulary).hasOnlyNotes,
    }),

    /** Keeps what the makers measured. It counts as a message, by how much that is. */
    takeRounds: (
      told: readonly Round[],
      now: number,
      most = Infinity,
    ): RoundsTaken | Refused | TooMany => {
      const full = messages.isFull('with key', most, now)
      if (full !== null) return full

      return sql.whole(() => {
        const outcome = rounds.take(told, now)
        if ('refused' in outcome) return outcome

        const things = told.reduce((sum, { measurements }) => sum + measurements.length, 0)
        messages.add('came', 'with key', now, Math.ceil(things / IN_ONE))
        const groups = new Set(outcome.taken.map(({ group }) => group))
        const wentByThemselves = [...groups].filter((group) => repairs.noticeMeasured(group, now))
        const wentNow = sendOpen(now)
        return { ...outcome, toTell: wentNow || wentByThemselves.length > 0 }
      })
    },

    /** What was measured. */
    rounds: { all: rounds.all, of: rounds.of },

    /** The same, as its pages tell it. */
    measured: news.measured,

    /** Takes what the makers call the events, and says which of those have no name. */
    takeNames: (text: string): Named | Refused => namesOfEvents.take(text),

    takeFace: faces.take,
    face: faces.now,

    names: (): EventNames => namesOfEvents.all(),

    /** What has all of these words, with at most so many problems and events. */
    find: (words: readonly string[], now: number, most: number): FoundHere => ({
      ...news.find(words, now, most),
      ...eventsFound(words, now, most),
      measurements: news.measured.find(words, now, most),
      notes: notes.find(words, most),
    }),

    /** Who used the project in this time, or null when that was not seen whole. */
    used: (period: Period, now: number): Used | null => users.used(period, vocabulary.users, now),

    /** All of it but the source maps, for its makers to take along, in pieces that follow each other. */
    asJson: (): Generator<string> => AsJson.of(sql),
  }
}

export type Kept = ReturnType<typeof keptOf>

/** All that Reflex keeps of one project. */
export const Ledger = {
  /** Opens the ledger in a database, which stays empty until a vocabulary is published. */
  open: (database: Sql, setting: Setting) => {
    const sql = OneReading.of(database)
    const isThere = Schema.isThere(sql)
    const updated = isThere ? Schema.update(sql) : null

    const aboutNow = () => {
      const row = onlyRow(sql.run(`SELECT vocabulary, began FROM about`))
      const vocabulary = Vocabulary.again(Column.text(row, 'vocabulary'))
      return { vocabulary, began: Column.number(row, 'began') }
    }

    const load = (): Kept => {
      const { vocabulary, began } = aboutNow()
      // An older version goes on telling what it always told, and that is known by the same words.
      const all = Words.addedTo(vocabulary, FormerWords.in(sql).all())
      return keptOf(sql, setting, all, began)
    }

    let kept = isThere ? load() : null

    return {
      /** From which number its tables came to which, or null when they were up to date. */
      updated: (): Updated | null => updated,

      /** What is kept, or null of a project that never published a vocabulary. */
      kept: (): Kept | null => kept,

      /** Takes the vocabulary of the project, in the place of any that it had. */
      publish: (text: string, now: number): { readonly published: true } | Refused => {
        const reading = Vocabulary.read(text)
        if ('refused' in reading) return reading

        sql.whole(() => {
          if (kept === null) Schema.create(sql)
          else FormerWords.in(sql).change(aboutNow().vocabulary, reading.read, now)
          const all = Words.addedTo(reading.read, FormerWords.in(sql).all())
          KnownEvents.in(sql).keep(ProjectEvent.all(all.events), now)
          sql.run(
            `INSERT INTO about (only, vocabulary, began) VALUES (1, ?1, ?2)
            ON CONFLICT DO UPDATE SET vocabulary = excluded.vocabulary`,
            text,
            now,
          )
        })
        kept = load()
        return { published: true }
      },
    }
  },
} as const
