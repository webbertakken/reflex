import { Measured, Standing, type Budget } from '@reflex/measuring'
import { Task, type Act } from '@reflex/tasks'
import { FactAt, type FactOfMeasurement } from './fact-at.ts'
import { MeasuredBriefly } from './measured-briefly.ts'
import type { MeasuredWhen, MeasuredWish, MoveKept } from './measured-when.ts'
import { COMMIT, Measurements, NO_COMMIT, type MeasurementKept } from './measurements.ts'
import type { Acted, Done, Refused } from './repairs.ts'
import { Column, type Sql } from './sql.ts'
import { Tasks, taskOf } from './tasks.ts'
import { LAST, whyOfMeasurement, type WhyOfMeasurement } from './whys.ts'

/** What a person decides about a measurement: docs/specs/015-measurements/measurements.md, "A task at a measurement". */
export type MeasuredDecision = MeasuredWish | 'later' | 'undo'

type Kept = WhyOfMeasurement & { readonly id: number }

const DONE: Done = { done: true }

const refuse = (refused: string): Refused => ({ refused })

const factOf = (path: string): FactOfMeasurement => ({ measurement: path, name: 'measured' })

const isOpen = (kept: Kept | null): kept is Kept =>
  kept?.task.state === 'waiting' || kept?.task.state === 'in hand'

export const MeasuredTasks = {
  /** The task that settled how near a measurement is to its budget, or null without one. */
  settled: (sql: Sql, path: string): Task | null => {
    const [row] = sql.run(
      `SELECT task FROM tasks JOIN whys USING (id)
      WHERE fact = ? AND task ->> 'state' = 'repaired' ORDER BY id DESC LIMIT 1`,
      FactAt.address(factOf(path)),
    )
    return row === undefined ? null : taskOf(row)
  },

  /** With what works out anew where a measurement stands. */
  in: (sql: Sql, judge: (path: string) => void) => {
    const [measurements, tasks] = [Measurements.in(sql), Tasks.in(sql)]

    const at = (path: string): Kept | null => {
      const fact = factOf(path)
      const [row] = sql.run(
        `SELECT id, value, put, measured, task FROM tasks JOIN whys USING (id)
        WHERE id = (${LAST} AND fact = ?)`,
        FactAt.address(fact),
      )
      return row === undefined
        ? null
        : { id: Column.number(row, 'id'), ...whyOfMeasurement(fact, row) }
    }

    const later = (path: string, over: number | null): void => {
      sql.run(`UPDATE measurements SET later = ? WHERE path = ?`, over, path)
    }

    /** What it moved lately, or null when it did not. */
    const moveOf = ({ number, standing }: MeasurementKept, now: number): MoveKept | null => {
      const move = Standing.movedLately(standing, now)
      const rounds = measurements.rounds(number, Measurements.lookedAt)
      const from = Number(standing.stretches.at(-1)?.from)
      const [before, began] = rounds.slice(from - 1, from + 1)
      return move && before && began ? { ...move, before, began } : null
    }

    const put = ({ number, path }: MeasurementKept, measured: MeasuredWhen, now: number): Done => {
      sql.run(
        `INSERT INTO whys (id, fact, value, measured) VALUES (?, ?, ?, ?)`,
        tasks.putAtFact(measured.wants === 'why' ? 'why' : 'repair', now),
        FactAt.address(factOf(path)),
        ...measurements.rounds(number, 1).map((last) => Measured.bound(last.measured)),
        JSON.stringify(measured),
      )
      later(path, null)
      return DONE
    }

    const act = (path: string, does: Act, now: number): Acted | Refused => {
      const kept = at(path)
      if (kept === null) return refuse('it is not on the queue')
      if (does.does === 'done' && !COMMIT.test(does.version)) return NO_COMMIT

      const outcome = Task.after(kept.task, does, now)
      if ('refused' in outcome) return outcome
      tasks.done(kept, does, outcome.task, now)
      if (does.does === 'done') judge(path)
      return { ...outcome, isMeasured: true }
    }

    const undo = ({ path }: MeasurementKept, now: number): Done | Refused => {
      if (!isOpen(at(path))) {
        later(path, null)
        return DONE
      }
      const outcome = act(path, { does: 'take back' }, now)
      return 'refused' in outcome ? outcome : DONE
    }

    return {
      /** The last that was asked of a measurement, or null when nothing was. */
      at,

      act,

      /** The budget that is too close to tell, where somebody has to say what becomes of it, or null. */
      asks: (one: MeasurementKept, now: number): Budget | null => {
        const { standing, later: after, path } = one
        const isAsked =
          Standing.state(standing, now) === 'too close' &&
          MeasuredBriefly.isLately(one, now) &&
          (after === null || standing.over > after) &&
          !isOpen(at(path))
        return isAsked ? standing.budget : null
      },

      decide: (path: string, decision: MeasuredDecision, now: number): Done | Refused => {
        const one = measurements.at(path)
        if (one === null) return refuse('nothing with this address is measured')
        if (decision === 'undo') return undo(one, now)

        const open = at(path)
        if (isOpen(open)) {
          if (open.measured.wants === decision) return DONE
          return refuse(open.task.state === 'waiting' ? 'it is on the queue' : 'an agent has it')
        }

        const { group, name, unit, standing } = one
        const { budget, wouldHold, over, of } = standing
        if (decision === 'why') {
          const move = moveOf(one, now)
          return move === null
            ? refuse('it did not move in the last 14 days')
            : put(one, { wants: decision, group, name, unit, budget, move }, now)
        }
        if (budget === null || wouldHold === null) {
          return refuse('it is not too close to its budget to tell')
        }
        if (decision !== 'later') {
          return put(one, { wants: decision, group, name, unit, budget, wouldHold, over, of }, now)
        }
        later(path, over)
        return DONE
      },
    }
  },
} as const
