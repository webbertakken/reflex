import type { Place, Vocabulary } from '@reflex/messages'
import { KnownSentence, Problem, Version, type Handling, type Standing } from '@reflex/problems'
import { Task, Trust, type Act } from '@reflex/tasks'
import type { MetError } from './met-errors.ts'
import { Problems, type ProblemKept } from './problems.ts'
import type { Sql } from './sql.ts'
import { Tasks, type TaskKept } from './tasks.ts'
import { Trusts, type Asking } from './trusts.ts'
import { Versions } from './versions.ts'

export type Refused = { readonly refused: string }
export type Done = { readonly done: true }

/** What a person decides about a problem: docs/specs/008-tasks/tasks.md, "Onto the queue". */
export type Decision = 'repair' | 'only count' | 'undo'

/** A problem, and where it stands. */
export type ProblemNow = ProblemKept & {
  readonly standing: Standing
  /** The task that asks for its repair, or null when there is none. */
  readonly task: Task | null
  readonly wentByItself: boolean
}

/** What happened since a moment. */
export type Happened = {
  readonly came: number
  readonly proven: number
  readonly failed: number
}

const DONE: Done = { done: true }

const refuse = (refused: string): Refused => ({ refused })

/** From the first error of a problem to the proof of its repair. */
export const Repairs = {
  in: (sql: Sql, vocabulary: Vocabulary) => {
    const [problems, versions] = [Problems.in(sql, vocabulary), Versions.in(sql)]
    const [tasks, trusts] = [Tasks.in(sql), Trusts.in(sql)]

    const handlingOf = ({ place, onlyCounted }: ProblemKept, kept: TaskKept | null): Handling => {
      if (onlyCounted) return 'only counted'

      const task = kept?.task
      if (task?.state === 'waiting' || task?.state === 'in hand') return task.state
      if (kept === null || task?.state !== 'repaired') return 'new'

      const { expected } = kept
      return {
        repairedIn: versions.find(place, task.version),
        foundProven: expected === null ? null : { expected },
      }
    }

    const standingOf = (problem: ProblemKept, kept: TaskKept | null): Standing =>
      Problem.standing(handlingOf(problem, kept), problem.versions)

    const follow = (sentence: KnownSentence | null, after: (trust: Trust) => Trust): void => {
      const kind = KnownSentence.kindOfRepair(sentence)
      if (kind !== null) trusts.keep(kind, after(trusts.of(kind)))
    }

    /** Notes that a repair does not hold, once, and takes back the trust in its kind. */
    const fail = (kept: TaskKept, sentence: KnownSentence | null, now: number): void => {
      if (kept.failed !== null) return
      tasks.fail(kept, now)
      follow(sentence, Trust.failed)
    }

    /** Judges a repair by all that was counted, when that is enough to judge by. */
    const weigh = (kept: TaskKept, now: number): void => {
      const problem = problems.get(kept.problem)
      const standing = standingOf(problem, kept)

      if (standing.state === 'back') fail(kept, problem.sentence, now)
      if (standing.state === 'proven' && kept.proven === null) {
        tasks.prove(kept, standing.expected, now)
        follow(problem.sentence, Trust.proven)
      }
    }

    const asItIs = (problem: ProblemKept): ProblemNow => {
      const kept = tasks.current(problem.number)
      return {
        ...problem,
        standing: standingOf(problem, kept),
        task: kept?.task ?? null,
        wentByItself: kept?.wentByItself ?? false,
      }
    }

    const find = (number: number): ProblemNow | null => {
      const problem = problems.find(number)
      return problem === null ? null : asItIs(problem)
    }

    const act = (number: number, does: Act, now: number): { readonly task: Task } | Refused => {
      const [problem, kept] = [problems.find(number), tasks.current(number)]
      if (problem === null) return refuse(`there is no problem ${number}`)
      if (kept === null) return refuse('it is not on the queue')

      const outcome = Task.after(kept.task, does, now)
      if ('refused' in outcome) return outcome

      const { task } = outcome
      tasks.done(kept, does, task, now)
      if (does.does === 'done') {
        versions.name(problem.place, does.version, now)
        weigh({ ...kept, task }, now)
      }
      return { task }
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

        const { task, onlyCounted } = problem
        const { state } = problem.standing
        if (task?.state === 'repaired' && state !== 'back' && !onlyCounted) {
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

        if (decision !== 'only count') problems.onlyCount(number, null)
        else if (!onlyCounted) problems.onlyCount(number, now)
        if (decision === 'repair') tasks.put(number, false, now)
        return DONE
      },

      /** Puts a new problem on the queue by itself, when its kind of repair earned that, and says so. */
      letGo: ({ problem, isNew, sentence }: MetError, now: number): boolean => {
        const kind = KnownSentence.kindOfRepair(sentence)
        if (!isNew || kind === null || !Problem.isMadeBy(sentence)) return false

        const trust = Trust.letGo(trusts.of(kind), now)
        if (trust === null) return false
        trusts.keep(kind, trust)
        tasks.put(problem, true, now)
        return true
      },

      /** Sees that a repair does not hold, when an error comes from a version that has it. */
      notice: (
        { problem, sentence }: MetError,
        from: { readonly place: Place; readonly version: string },
        now: number,
      ): void => {
        const kept = tasks.current(problem)
        if (kept?.task.state !== 'repaired') return

        const spoke = versions.find(from.place, from.version)
        const repaired = versions.find(from.place, kept.task.version)
        if (Version.holds(spoke, repaired)) fail(kept, sentence, now)
      },

      /** Judges every repair that waits for its proof. */
      settle: (now: number): void => {
        for (const kept of tasks.toJudge()) weigh(kept, now)
      },

      happened: (since: number): Happened => ({
        came: problems.cameSince(since).filter(Problem.isMadeBy).length,
        ...tasks.judgedSince(since),
      }),

      /** The kinds of repair that ask whether the next may go without a person. */
      trusts: (): Asking[] => trusts.asking(),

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
