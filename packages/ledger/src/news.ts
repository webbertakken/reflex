import { Day } from '@reflex/counting'
import type { Vocabulary } from '@reflex/messages'
import { Met, Problem, Stopped } from '@reflex/problems'
import type { Task } from '@reflex/tasks'
import type { AutofixNow } from './autofix.ts'
import type { EventsKnown } from './events-found.ts'
import { History, type Happening } from './history.ts'
import { Hours } from './hours.ts'
import { LeftOutLately } from './left-out-lately.ts'
import type { FaultOfProblem } from './logs.ts'
import { MeasuredBriefly } from './measured-briefly.ts'
import { MeasuredNow, type MeasurementsAsking, type MeasurementsFound } from './measured-now.ts'
import { MEASURED, MeasuredProblems } from './measured-problems.ts'
import type { MeasuredTasks } from './measured-tasks.ts'
import type { MessagesTaken } from './messages-taken.ts'
import type { NamesOfEvents } from './names-of-events.ts'
import { Notes, type NoteKept, type NotesFound } from './notes.ts'
import { Problems } from './problems.ts'
import { Pulse, type StandsNow } from './pulse.ts'
import { Rates, type Rate } from './rates.ts'
import { Repairs, type Happened, type ProblemNow } from './repairs.ts'
import { ReportJoins } from './report-joins.ts'
import type { QueuedReport, ReportAlike, ReportsInNews, ReportsRead } from './reports-read.ts'
import { Repositories, type WaysLately } from './repositories.ts'
import { Runs, type Heard } from './runs.ts'
import { Column, type Sql } from './sql.ts'
import { taskIn, type TaskKept } from './tasks.ts'
import type { Asking } from './trusts.ts'
import type { Users, UsedOverTime } from './users.ts'
import { Whys, type WhyInNews, type WhyInState, type WhyState } from './whys.ts'
import { hasAll } from './words.ts'

export type ProblemState =
  /** What is asked of a person. */
  | 'new'
  | 'asking'
  | 'back'
  /** What goes on without one. */
  | 'closed'
  | 'proven'
  | 'repaired'
  | 'in hand'
  | 'waiting'

export type ProblemInNews = ProblemNow & {
  readonly rate: Rate
  readonly hours: Hours
  /** How many people wrote about it, where anybody did. */
  readonly wrote?: number
}

export type ProblemsInState = {
  readonly all: number
  /** Those that go on for more than a very few, those that go on, and then those that cost the most by waiting; or, of the proven ones, those proven last. */
  readonly first: readonly ProblemInNews[]
}

/** What a project has to tell to somebody who was away since a moment. */
export type News = Happened &
  Heard & {
    readonly users: Vocabulary['users']
    readonly problems: { readonly [state in ProblemState]: ProblemsInState }
    /** How many of those that a person decides about go on for more than a very few, and so need somebody now. */
    readonly pressing: { readonly [state in 'new' | 'back']: number }
    /** What was asked at its facts and is still open, or was answered since then. */
    readonly whys: { readonly [state in WhyState]: WhyInState }
    /** The kinds of repair that ask whether the next may go without a person. */
    readonly trusts: readonly Asking[]
    /** What people reported and somebody has to see to. */
    readonly reports: ReportsInNews
    /** Whether anybody ever wrote a note. */
    readonly hasNotes: boolean
    /** Whether that is all there is to it, for its makers named nothing that it may tell. */
    readonly hasOnlyNotes: boolean
    /** Whether each problem goes to an agent by itself. */
    readonly isAutofixed: boolean
    /** How many messages came in this month. */
    readonly messages: MessagesTaken
    /** What was left out of them lately, or null when nothing was. */
    readonly leftOut: LeftOutLately | null
    /** How what is measured stands, and how much of it was measured since then, or null without any. */
    readonly measured:
      | (MeasuredBriefly & { readonly came: number; readonly asking: MeasurementsAsking })
      | null
    readonly pulse: Pulse
  }

/** What the page of a project tells. */
export type ProjectWhole = {
  /** Of the last 30 days. */
  readonly news: News
  readonly autofix: AutofixNow
  /** What nobody is asked to repair: a person chose so, or it is an error of its user. */
  readonly onlyCounted: ProblemsInState
  readonly usedOverTime: UsedOverTime
  /** Null where repositories are not counted by their way in, or no month was seen whole. */
  readonly ways: WaysLately | null
  /** How many came since Monday, or null where nobody knows. */
  readonly thisWeek: number | null
  /** How many reports of people are kept. */
  readonly reported: number
}

export type QueuedRepair = ProblemNow & { readonly task: Task; readonly rate: Rate }

/** What agents can take, and what they have. */
export type Queue = {
  readonly users: Vocabulary['users']
  readonly repairs: readonly QueuedRepair[]
  readonly whys: readonly WhyInNews[]
  readonly reports: readonly QueuedReport[]
  /** How bad it is what they ask about, where the makers call it bad, or null when none does. */
  readonly bad: Pick<Pulse, 'vital' | 'felt'> | null
}

/** All that is known of one problem. */
export type ProblemWhole = {
  readonly problem: ProblemInNews
  readonly history: readonly Happening[]
  /** What was asked at its facts, the last one first. */
  readonly whys: readonly WhyInNews[]
  readonly users: Vocabulary['users']
  /** The log lines that say the same, where there are any. */
  readonly written: readonly FaultOfProblem[]
  /** Whose reports go with it, the first one first. */
  readonly wrote: readonly ReportAlike[]
  /** What was written about it, the last first. */
  readonly notes: readonly NoteKept[]
  /** Where its makers show what changed between two versions, where they say so. */
  readonly changesAt?: string
}

/** What a project has by some words: docs/specs/004-interface-design/parts.md, "Find". */
export type FoundHere = EventsKnown &
  Heard & {
    readonly problems: ProblemsInState
    readonly measurements: MeasurementsFound
    readonly notes: NotesFound
  }

type Candidate = {
  readonly number: number
  /** All that it can be found by. */
  readonly called: string
  readonly state: ProblemState | 'only counted' | null
  readonly rate: Rate
  /** When its repair was proven, or when Reflex closed it by itself. */
  readonly over: number | null
  readonly task: Task | null
}

/** The states of a problem whose task is on the queue. */
const OPEN: ReadonlySet<Candidate['state']> = new Set(['waiting', 'in hand', 'asking'])

/** The states in which a problem asks something of a person. */
const ASKING: ReadonlySet<Candidate['state']> = new Set(['new', 'asking', 'back'])

/** The states of a problem that has its repair, or needs none. */
const MENDED: ReadonlySet<Candidate['state']> = new Set(['repaired', 'proven', 'closed'])

const stateOf = (kept: TaskKept | null, isAlive: boolean): ProblemState | null => {
  if (kept === null || kept.failed !== null) {
    if (!isAlive) return null
    return kept === null ? 'new' : 'back'
  }
  if (kept.proven !== null) return 'proven'

  const { task } = kept
  if (task.state === 'in hand') return task.question?.chosen === null ? 'asking' : 'in hand'
  return task.state === 'waiting' ? 'waiting' : 'repaired'
}

const MONTH = 30 * 86_400_000

/** A budget that is broken costs nobody a visit that fails. */
const NOBODY_WAITS: Rate = { errors: 0, during: MONTH, silentFor: 0, goesOn: false }

const costOf = ({ rate: { errors, during } }: Candidate): number => errors / during

/** What only older versions still have goes on for nobody who has the newest. */
const unlessStopped = (rate: Rate, versions: ProblemNow['versions']): Rate =>
  rate.goesOn && Stopped.of({ versions, rate }) !== null ? { ...rate, goesOn: false } : rate

export const News = {
  in: (
    sql: Sql,
    vocabulary: Vocabulary,
    users: ReturnType<typeof Users.in>,
    messages: ReturnType<typeof MessagesTaken.in>,
    measuredTasks: ReturnType<typeof MeasuredTasks.in>,
    names: ReturnType<typeof NamesOfEvents.in>,
    reports: Pick<ReturnType<typeof ReportsRead.in>, 'queued' | 'inNews' | 'count'>,
  ) => {
    const { sentenceOf } = Problems.in(sql, vocabulary)
    const { find, get, happened, trusts, autofix, isAutofixed } = Repairs.in(sql, vocabulary)
    const [measured, counts] = [MeasuredProblems.in(sql), MeasuredBriefly.in(sql)]
    const [hours, whys] = [Hours.in(sql), Whys.in(sql, vocabulary)]
    const [leftOut, joins] = [LeftOutLately.in(sql), ReportJoins.in(sql)]
    const pulse = Pulse.in(sql, vocabulary, users, names, whys.ofEvent)
    const repositories = Repositories.in(sql, vocabulary.ways)

    /** The ways in of the last month, or null when nobody can tell. */
    const waysLately = (now: number): WaysLately | null => {
      const month = Day.month(Day.of(new Date(now))) - 1
      const isTold = Object.keys(vocabulary.ways).length > 0 && vocabulary.users === 'repositories'
      if (!isTold || !users.isWhole({ month }, now)) return null

      const before = users.isWhole({ month: month - 1 }, now) ? repositories.byWay(month - 1) : []
      const ways = repositories
        .byWay(month)
        .map((one, nth) => ({ ...one, before: before[nth]?.repositories ?? null }))
      return { month, ways }
    }

    /** Every problem that was not proven before this moment. */
    const candidates = (since: number, now: number): Candidate[] =>
      sql
        .run(
          `WITH ${Rates.COUNTED}
          SELECT number, place, step, words, file, first, only_counted,
            coalesce(in_a_day, 0) AS in_a_day, coalesce(in_a_month, 0) AS in_a_month,
            coalesce(last_began, 0) AS last_began, coalesce(pause, 0) AS pause,
            closings.at AS closed, closings.runs AS closed_after,
            tasks.*
          FROM problems LEFT JOIN counted ON counted.problem = number
          LEFT JOIN closings ON closings.problem = number AND came_back IS NULL
          LEFT JOIN tasks ON tasks.id = (SELECT max(id) FROM tasks
            WHERE tasks.problem = number AND task ->> 'state' <> 'taken back')
          WHERE (counted.problem IS NOT NULL OR place = '${MEASURED}')
            AND (proven IS NULL OR failed IS NOT NULL OR proven >= ?3)`,
          ...Rates.moments(now),
          since,
        )
        .map((row) => {
          const kept = row['id'] === null ? null : taskIn(row)
          const [number, step] = [Column.number(row, 'number'), Column.text(row, 'step')]
          const isAlive =
            row['place'] === MEASURED
              ? measured.isListed(step, now)
              : Column.number(row, 'in_a_month') > 0
          const sentence = sentenceOf(row)
          const closed = Column.orNull(row, 'closed')
          // What a person closed is over for them, and what Reflex closed they have to hear once.
          const isToTell = closed !== null && row['closed_after'] !== null && closed >= since
          const isForRepair = row['only_counted'] === null && Problem.isMadeBy(sentence)
          return {
            number,
            called: [
              number,
              step,
              Column.text(row, 'words'),
              Column.text(row, 'file'),
              sentence?.means,
              sentence?.repair,
            ].join(' '),
            state: isForRepair
              ? isToTell
                ? 'closed'
                : stateOf(kept, isAlive && closed === null)
              : isAlive
                ? 'only counted'
                : null,
            rate:
              row['place'] === MEASURED
                ? NOBODY_WAITS
                : Rates.in(row, Column.number(row, 'first'), now),
            over: isToTell ? closed : (kept?.proven ?? null),
            task: kept?.task ?? null,
          }
        })

    const inNews = (problem: ProblemNow, rate: Rate, now: number): ProblemInNews => {
      const wrote = joins.countOf(problem.number)
      return {
        ...problem,
        rate: unlessStopped(rate, problem.versions),
        hours: hours.of(problem, problem.task, now),
        ...(wrote > 0 ? { wrote } : {}),
      }
    }

    const measuredNow = MeasuredNow.in(sql, measuredTasks, (number, now) =>
      inNews(get(number), NOBODY_WAITS, now),
    )

    /** The problems by their state, each with the first of them. */
    const standings = (since: number, now: number, most: number) => {
      // One is asked for to put them in order, and again to be shown, and nothing changes meanwhile.
      const met = new Map<number, ProblemNow>()
      const getOnce = (number: number): ProblemNow => {
        const problem = met.get(number) ?? get(number)
        met.set(number, problem)
        return problem
      }

      const those = candidates(since, now).map((one) => {
        if (!one.rate.goesOn) return { ...one, isMetOn: false }
        const problem = getOnce(one.number)
        const rate = unlessStopped(one.rate, problem.versions)
        return { ...one, rate, isMetOn: rate.goesOn && !Met.isByFew(problem) }
      })
      const byState = Map.groupBy(those, ({ state }) => state)
      const stateNow = new Map(
        [...byState].flatMap(([state, all]) => all.map(({ number }) => [number, state] as const)),
      )
      const standsNow = (problem: number): StandsNow => {
        const state = stateNow.get(problem)
        if (state === 'only counted') return state
        // What was proven before somebody looked is in no list any more.
        return state && !MENDED.has(state) ? 'open' : 'mended'
      }
      const inState = (state: Candidate['state']): ProblemsInState => {
        const all = byState.get(state) ?? []
        const inOrder = all.toSorted(
          (one, other) =>
            Number(other.over) - Number(one.over) ||
            Number(other.isMetOn) - Number(one.isMetOn) ||
            Number(other.rate.goesOn) - Number(one.rate.goesOn) ||
            costOf(other) - costOf(one) ||
            one.number - other.number,
        )
        return {
          all: all.length,
          first: inOrder
            .slice(0, most)
            .map(({ number, rate }) => inNews(getOnce(number), rate, now)),
        }
      }
      const pressing = (state: ProblemState): number =>
        (byState.get(state) ?? []).filter(({ isMetOn }) => isMetOn).length
      /** A problem that nobody mended yet, with how its errors come, or null once it has its repair. */
      const asOpen = (number: number): ProblemInNews | null => {
        const isOpen = standsNow(number) !== 'mended'
        const one = those.find((other) => isOpen && other.number === number)
        return one === undefined ? null : inNews(getOnce(number), one.rate, now)
      }
      return { inState, standsNow, asOpen, pressing }
    }

    const measuredSince = (since: number, now: number, most: number): News['measured'] => {
      const those = counts.now(now)
      return (
        those && {
          ...those,
          came: counts.cameSince(since),
          asking: measuredNow.asking(now, most),
        }
      )
    }

    const newsOf = (
      { inState: standing, standsNow, pressing }: ReturnType<typeof standings>,
      since: number,
      now: number,
      most: number,
    ): News => ({
      users: vocabulary.users,
      ...Runs.in(sql).heard(),
      messages: messages.of(now),
      leftOut: leftOut.of(now),
      measured: measuredSince(since, now, most),
      ...happened(since),
      problems: {
        new: standing('new'),
        asking: standing('asking'),
        back: standing('back'),
        closed: standing('closed'),
        proven: standing('proven'),
        repaired: standing('repaired'),
        'in hand': standing('in hand'),
        waiting: standing('waiting'),
      },
      pressing: { new: pressing('new'), back: pressing('back') },
      whys: whys.since(since, most),
      trusts: trusts(),
      reports: reports.inNews(most),
      ...Notes.standing(sql, vocabulary),
      isAutofixed: isAutofixed(),
      pulse: pulse.of(now, standsNow),
    })

    return {
      /** What the project is there for: who came, or the first group of its makers. */
      counts: pulse.counts,

      /** All that the page of a project tells, with at most so many problems in each state. */
      project: (now: number, most: number): ProjectWhole => {
        const since = now - MONTH
        const standing = standings(since, now, most)
        return {
          news: newsOf(standing, since, now, most),
          autofix: autofix(now),
          onlyCounted: standing.inState('only counted'),
          usedOverTime: users.overTime(vocabulary.users, now),
          ways: waysLately(now),

          thisWeek: users.soFar({ week: Day.week(Day.of(new Date(now))) }, vocabulary.users),
          reported: reports.count(),
        }
      },

      /** What is measured, as its pages tell it. */
      measured: measuredNow,

      queue: (now: number): Queue => {
        const { asking, waiting, 'in hand': inHand } = whys.since(now, Infinity)
        const open = [asking, waiting, inHand].flatMap(({ first }) => first)
        return {
          users: vocabulary.users,
          repairs: candidates(now, now).flatMap(({ number, rate, state, task }) =>
            task !== null && OPEN.has(state) ? [{ ...get(number), rate, task }] : [],
          ),
          whys: open,
          reports: reports.queued(),
          bad: open.some(({ fact }) => 'event' in fact) ? pulse.bad(now) : null,
        }
      },

      /** All that the page of a problem tells, or null when there is no such problem. */
      whole: (
        number: number,
        now: number,
      ): Omit<ProblemWhole, 'written' | 'wrote' | 'notes'> | null => {
        const problem = find(number)
        return (
          problem && {
            problem: inNews(
              problem,
              problem.measured ? NOBODY_WAITS : Rates.of(sql, problem, now),
              now,
            ),
            history: History.of(sql, number),
            whys: whys.ofProblem(number),
            users: vocabulary.users,
          }
        )
      },

      /** Which problems have all of these words, with at most so many of them. */
      find: (
        words: readonly string[],
        now: number,
        most: number,
      ): Omit<FoundHere, keyof EventsKnown | 'measurements' | 'notes'> => {
        const isIt = ({ number }: Candidate): boolean => words.includes(String(number))
        const problems = candidates(0, now)
          .filter(({ called }) => hasAll(called, words))
          .toSorted(
            (one, other) =>
              Number(isIt(other)) - Number(isIt(one)) ||
              Number(ASKING.has(other.state)) - Number(ASKING.has(one.state)) ||
              costOf(other) - costOf(one) ||
              other.number - one.number,
          )
        return {
          ...Runs.in(sql).heard(),
          problems: {
            all: problems.length,
            first: problems
              .slice(0, most)
              .map(({ number, rate }) => inNews(get(number), rate, now)),
          },
        }
      },

      /** What is told of each problem that is open, by its number, and null of one that has its repair by now. */
      open: (now: number): ((problem: number) => ProblemInNews | null) =>
        standings(now, now, 0).asOpen,

      of: (since: number, now: number, most: number): News =>
        newsOf(standings(since, now, most), since, now, most),
    }
  },
} as const
