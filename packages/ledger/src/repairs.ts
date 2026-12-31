import type { Place, Vocabulary } from '@reflex/messages'
import {
  KnownSentence,
  Problem,
  Stopped,
  Version,
  type Handling,
  type Standing,
} from '@reflex/problems'
import { Task, Trust, type Act } from '@reflex/tasks'
import { Autofix, type AutofixNow, type AutofixTurn } from './autofix.ts'
import { Closings, type Closing } from './closings.ts'
import { MEASURED, MeasuredProblems } from './measured-problems.ts'
import { COMMIT, NO_COMMIT } from './measurements.ts'
import type { MetError } from './met-errors.ts'
import { Problems, type ProblemKept } from './problems.ts'
import { Rates } from './rates.ts'
import { ReportJoins } from './report-joins.ts'
import { Rounds } from './rounds.ts'
import type { Sql } from './sql.ts'
import { Tasks, type TaskKept } from './tasks.ts'
import { Trusts, type Asking } from './trusts.ts'
import { Versions } from './versions.ts'

export type Refused = { readonly refused: string }
export type Done = { readonly done: true }

/** A task after somebody did something with it. */
export type Acted = {
  readonly task: Task
  /** Whether rounds tell how it ends, which know commits alone. */
  readonly isMeasured?: boolean
  /** What came out since the task was taken, when nobody ever heard of the version that holds the repair. */
  readonly newer?: string
  /** How many people wrote about it, and read what it ended with. */
  readonly tells?: number
}

/** What a person decides about a problem: docs/specs/008-tasks/tasks.md, "Onto the queue". */
export type Decision = 'repair' | 'only count' | 'close' | 'undo'

/** A problem, and where it stands. */
export type ProblemNow = ProblemKept & {
  readonly standing: Standing
  /** The task that asks for its repair, or null when there is none. */
  readonly task: Task | null
  readonly wentByItself: boolean
  /** What says that it is over, or null while nothing does. */
  readonly closing: Closing | null
}

/** What happened since a moment. */
export type Happened = {
  readonly came: number
  readonly proven: number
  readonly failed: number
}

const DONE: Done = { done: true }

/** Where a repair no longer stands in the way of what a person decides. */
const OPEN_AGAIN: ReadonlySet<Standing['state']> = new Set(['back', 'only counted', 'closed'])

/** History makes no problem of what nobody measures any more. */
const FRESH = 14 * 86_400_000

/** So long the hours of errors are kept, and what had none since is in no list. */
const MONTH = 30 * 86_400_000

const refuse = (refused: string): Refused => ({ refused })

/** From the first error of a problem to the proof of its repair. */
export const Repairs = {
  in: (sql: Sql, vocabulary: Vocabulary) => {
    const [problems, versions] = [Problems.in(sql, vocabulary), Versions.in(sql)]
    const [tasks, trusts, closings] = [Tasks.in(sql), Trusts.in(sql), Closings.in(sql)]
    const [rounds, measured] = [Rounds.in(sql), MeasuredProblems.in(sql)]
    const [autofix, joins] = [Autofix.in(sql), ReportJoins.in(sql)]

    const standingOf = (
      { number, place, step, onlyCounted, versions: counted, pause }: ProblemKept,
      kept: TaskKept | null,
    ): Standing => {
      const handling = (said: Handling): Standing => Problem.standing(said, counted, pause)
      if (onlyCounted) return handling('only counted')
      if (closings.current(number) !== null) return handling('closed')

      const task = kept?.task
      if (task?.state === 'waiting' || task?.state === 'in hand') return handling(task.state)
      if (kept === null || task?.state !== 'repaired') return handling('new')

      const { expected } = kept
      const foundProven = expected === null ? null : { expected }
      if (place === MEASURED) return measured.repaired(step, foundProven)
      return handling({ repairedIn: versions.find(place, task.version), foundProven })
    }

    const follow = (sentence: KnownSentence | null, after: (trust: Trust) => Trust): void => {
      const kind = KnownSentence.kindOfRepair(sentence)
      if (kind !== null) trusts.keep(kind, after(trusts.of(kind)))
    }

    /** Notes that a repair does not hold, once, and takes back the trust in its kind. */
    const fail = (kept: TaskKept, sentence: KnownSentence | null, now: number): void => {
      if (kept.failed !== null) return
      tasks.fail(kept, now)
      joins.comeBack(kept.problem, now)
      follow(sentence, Trust.failed)
    }

    /** Whether its errors stayed away before its repair was out already, so that they may have stopped by themselves. */
    const hadStopped = (problem: ProblemKept, { task }: TaskKept, now: number): boolean => {
      // Of what is measured alone no error tells when it stopped.
      if (task.state !== 'repaired' || problem.place === MEASURED) return false
      const lastError = now - Rates.of(sql, problem, now).silentFor
      const { versions: counted, pause } = problem
      const repairedIn = task.version
      return Stopped.beforeRepair({ repairedIn, versions: counted, lastError, pause }) !== null
    }

    /** Judges a repair by all that was counted, when that is enough to judge by. */
    const weigh = (kept: TaskKept, now: number): void => {
      const problem = problems.get(kept.problem)
      const standing = standingOf(problem, kept)

      if (standing.state === 'back') fail(kept, problem.sentence, now)
      if (standing.state === 'proven' && kept.proven === null) {
        tasks.prove(kept, standing.expected, now)
        if (!hadStopped(problem, kept, now)) follow(problem.sentence, Trust.proven)
      }
    }

    const asItIs = (problem: ProblemKept): ProblemNow => {
      const kept = tasks.current(problem.number)
      return {
        ...problem,
        standing: standingOf(problem, kept),
        task: kept?.task ?? null,
        wentByItself: kept?.wentByItself ?? false,
        closing: closings.current(problem.number),
      }
    }

    const find = (number: number): ProblemNow | null => {
      const problem = problems.find(number)
      return problem === null ? null : asItIs(problem)
    }

    /** What came out since an agent took the task, when nobody heard of the version that it names. */
    const insteadOf = (place: Place, task: Task, does: Act): string | null => {
      if (does.does !== 'done' || task.state !== 'in hand') return null
      const other = versions.insteadOf(place, does.version, task.since)
      const named = { name: does.version, cameOut: Infinity }
      return other !== null && Version.mayHold(other, named) ? other.name : null
    }

    const act = (number: number, does: Act, now: number): Acted | Refused => {
      const [problem, kept] = [problems.find(number), tasks.current(number)]
      if (problem === null) return refuse(`there is no problem ${number}`)
      if (kept === null) return refuse('it is not on the queue')
      const { place, step } = problem
      if (place === MEASURED && does.does === 'done' && !COMMIT.test(does.version)) {
        return NO_COMMIT
      }

      const outcome = Task.after(kept.task, does, now)
      if ('refused' in outcome) return outcome

      const { task } = outcome
      const isJudged = kept.proven !== null || kept.failed !== null
      if (isJudged && task !== kept.task) return refuse('it has ended')

      const newer = place === MEASURED ? null : insteadOf(place, kept.task, does)
      tasks.done(kept, does, task, now)
      if (does.does === 'done') {
        if (place === MEASURED) rounds.judge(step)
        else versions.name(place, does.version, now)
        weigh({ ...kept, task }, now)
      }
      return { task, isMeasured: place === MEASURED, ...(newer === null ? {} : { newer }) }
    }

    /** Whether errors of it may still come: of what stopped a person is asked whether it is over. */
    const isGoingOn = (problem: ProblemKept, now: number): boolean =>
      problem.place === MEASURED
        ? measured.isListed(problem.step, now)
        : Stopped.of({ versions: problem.versions, rate: Rates.of(sql, problem, now) }) === null

    /**
     * Closes what waits for a person, once newer versions ran so long without an error that it would
     * prove a repair. What is only silent stays open: nothing else changed.
     */
    const closeByItself = (number: number, now: number): void => {
      const problem = asItIs(problems.get(number))
      const { state } = problem.standing
      if ((state !== 'new' && state !== 'back') || !Problem.isMadeBy(problem.sentence)) return

      const stop = Stopped.of({ versions: problem.versions, rate: Rates.of(sql, problem, now) })
      if (stop?.is !== 'only in older versions') return
      const { runs, since } = stop
      closings.close(number, since.name, now, { runs, during: now - since.cameOut })
      joins.letGo(number)
    }

    /** What autofix sends: every problem that nobody decided about, and that did not stop. */
    const forAutofix = (now: number): number[] =>
      autofix.undecided(now).filter((number) => {
        const problem = problems.get(number)
        return Problem.isMadeBy(problem.sentence) && isGoingOn(problem, now)
      })

    /** Puts them on the queue as far as there is room, and says whether any went. */
    const sendOpen = (now: number): boolean => {
      if (autofix.since() === null) return false
      const room = autofix.room(now)
      const those = room === 0 ? [] : forAutofix(now).slice(0, room)
      for (const number of those) tasks.put(number, true, now)
      return those.length > 0
    }

    /** Puts a new problem on the queue by itself, by autofix or since its kind of repair earned that, and says so. */
    const letGo = (
      { problem, isNew, sentence }: Pick<MetError, 'problem' | 'isNew' | 'sentence'>,
      now: number,
    ): boolean => {
      if (!isNew) return false
      if (autofix.since() !== null) return sendOpen(now)

      const kind = KnownSentence.kindOfRepair(sentence)
      if (kind === null || !Problem.isMadeBy(sentence)) return false

      const trust = Trust.letGo(trusts.of(kind), now)
      if (trust === null) return false
      trusts.keep(kind, trust)
      tasks.put(problem, true, now)
      return true
    }

    return {
      find,

      /** A problem that the ledger itself knows of. */
      get: (number: number): ProblemNow => asItIs(problems.get(number)),

      act,

      decide: (number: number, decision: Decision, now: number): Done | Refused => {
        const problem = find(number)
        if (problem === null) return refuse(`there is no problem ${number}`)
        if (!Problem.isMadeBy(problem.sentence)) return refuse('it is an error of its user')

        const { task, onlyCounted, versions: counted } = problem
        const { state } = problem.standing
        if (task?.state === 'repaired' && !OPEN_AGAIN.has(state)) {
          return refuse(`it is repaired in ${task.version}`)
        }
        if (state === 'waiting' || state === 'in hand') {
          if (decision === 'undo') {
            const outcome = act(number, { does: 'take back' }, now)
            return 'refused' in outcome ? outcome : DONE
          }
          if (state === 'in hand') return refuse('an agent has it')
          return decision === 'repair' ? DONE : refuse('it is on the queue')
        }

        if (decision === 'close') {
          const [first, ...later] = counted.map(({ version }) => version)
          // No version is known of what is measured alone.
          if (first === undefined) return refuse('its rounds tell when it is over')
          if (state === 'closed') return DONE
          closings.close(number, Version.last([first, ...later]).name, now)
        } else closings.open(number, now)
        if (decision !== 'only count') problems.onlyCount(number, null)
        else if (!onlyCounted) problems.onlyCount(number, now)
        if (decision === 'repair') tasks.put(number, false, now)
        if (decision === 'close' || decision === 'only count') joins.letGo(number)
        return DONE
      },

      letGo,
      sendOpen,

      /** Whether each problem goes by itself, and how many are open that would. */
      autofix: (now: number): AutofixNow => ({
        since: autofix.since(),
        open: forAutofix(now).length,
        most: Autofix.mostInADay,
        isFull: autofix.room(now) === 0,
      }),

      isAutofixed: (): boolean => autofix.since() !== null,

      turnAutofix: (turn: AutofixTurn, now: number): Done => {
        autofix.turn(turn, now)
        sendOpen(now)
        return DONE
      },

      /**
       * Makes a problem of a group that went over its budget, or judges the repair of the one that it
       * has. It says whether a new one went onto the queue by itself.
       */
      noticeMeasured: (group: string, now: number): boolean => {
        const number = measured.numberOf(group)
        if (number !== null) {
          const kept = tasks.current(number)
          if (kept?.task.state === 'repaired') weigh(kept, now)
          return false
        }
        if (!measured.isOpenSince(group, now - FRESH)) return false
        const begun = { problem: measured.begin(group), isNew: true }
        return letGo({ ...begun, sentence: measured.sentence(group) }, now)
      },

      /** Sees that a repair or a closing does not hold, when an error comes from a version that has it. */
      notice: (
        { problem, sentence }: MetError,
        from: { readonly place: Place; readonly version: string },
        now: number,
      ): void => {
        const isIn = (version: string): boolean =>
          Version.holds(versions.find(from.place, from.version), versions.find(from.place, version))
        const closing = closings.current(problem)
        if (closing !== null && isIn(closing.version)) closings.cameBack(problem, now)

        const kept = tasks.current(problem)
        if (kept?.task.state === 'repaired' && isIn(kept.task.version)) fail(kept, sentence, now)
      },

      /** Judges every repair that waits for its proof, and closes what is over without one. */
      settle: (now: number): void => {
        for (const kept of tasks.toJudge()) weigh(kept, now)
        for (const number of closings.mayClose(now - MONTH)) closeByItself(number, now)
      },

      happened: (since: number): Happened => ({
        came: problems.cameSince(since).filter(Problem.isMadeBy).length,
        ...tasks.judgedSince(since),
      }),

      /** The kinds of repair that ask whether the next may go without a person. With autofix all of them do. */
      trusts: (): Asking[] => (autofix.since() === null ? trusts.asking() : []),

      /** What a person says to that. */
      trust: (kind: string, said: 'yes' | 'no' | 'undo'): Done | Refused => {
        const outcome = Trust.answer(trusts.of(kind), said)
        if ('refused' in outcome) return outcome

        trusts.keep(kind, outcome.trust)
        return DONE
      },
    }
  },
} as const
