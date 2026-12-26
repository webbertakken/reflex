import type { Place, Vocabulary } from '@reflex/messages'
import { KnownSentence, Problem, Version, type Handling, type Standing } from '@reflex/problems'
import { Task, Trust, type Act } from '@reflex/tasks'
import { Problems, type MetError, type ProblemKept } from './problems.ts'
import type { Sql } from './sql.ts'
import { Tasks, type ActKept, type TaskKept } from './tasks.ts'
import { Trusts, type Asking } from './trusts.ts'
import { Versions } from './versions.ts'

export type Refused = { readonly refused: string }
export type Done = { readonly done: true }

/** What a person decides about a problem: docs/specs/008-tasks/tasks.md, "Onto the queue". */
export type Decision = 'repair' | 'only count' | 'undo'

/** A problem, where it stands, and all that was done about it. */
export type ProblemNow = ProblemKept & {
  readonly standing: Standing
  /** The task that asks for its repair, or null when there is none. */
  readonly task: Task | null
  readonly wentByItself: boolean
  readonly acts: readonly ActKept[]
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
      return task?.state === 'repaired' ? { repairedIn: versions.find(place, task.version) } : 'new'
    }

    const standingOf = (problem: ProblemKept, kept: TaskKept | null): Standing =>
      Problem.standing(handlingOf(problem, kept), problem.versions)

    /** Notes what became of a repair. The trust in its kind follows once, however often it is seen. */
    const judge = (
      kept: TaskKept,
      sentence: KnownSentence | null,
      verdict: 'proven' | 'failed',
      now: number,
    ): void => {
      if (kept.failed !== null || kept[verdict] !== null) return
      tasks.judge(kept, verdict, now)

      const kind = KnownSentence.kindOfRepair(sentence)
      if (kind !== null) trusts.keep(kind, Trust[verdict](trusts.of(kind)))
    }

    /** Judges a repair by all that was counted, when that is enough to judge by. */
    const weigh = (kept: TaskKept, now: number): void => {
      const problem = problems.get(kept.problem)
      const { state } = standingOf(problem, kept)

      if (state === 'proven') judge(kept, problem.sentence, 'proven', now)
      if (state === 'back') judge(kept, problem.sentence, 'failed', now)
    }

    const find = (number: number): ProblemNow | null => {
      const problem = problems.find(number)
      if (problem === null) return null

      const kept = tasks.current(number)
      return {
        ...problem,
        standing: standingOf(problem, kept),
        task: kept?.task ?? null,
        wentByItself: kept?.wentByItself ?? false,
        acts: tasks.acts(number),
      }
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

        problems.onlyCount(number, decision === 'only count')
        if (decision === 'repair') tasks.put(number, false, now)
        return DONE
      },

      /** Puts a new problem on the queue by itself, when its kind of repair earned that. */
      letGo: ({ problem, isNew, sentence }: MetError, now: number): void => {
        const kind = KnownSentence.kindOfRepair(sentence)
        if (!isNew || kind === null || !Problem.isMadeBy(sentence)) return

        const trust = Trust.letGo(trusts.of(kind), now)
        if (trust === null) return
        trusts.keep(kind, trust)
        tasks.put(problem, true, now)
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
        if (Version.holds(spoke, repaired)) judge(kept, sentence, 'failed', now)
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
      trust: (kind: string, said: 'yes' | 'no'): Done | Refused => {
        const outcome = Trust.answer(trusts.of(kind), said)
        if ('refused' in outcome) return outcome

        trusts.keep(kind, outcome.trust)
        return DONE
      },
    }
  },
} as const
