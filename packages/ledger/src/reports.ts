import { Day } from '@reflex/counting'
import {
  Answer,
  Report,
  StarsTold,
  type GoesWith,
  type Picture,
  type PictureTold,
} from '@reflex/reports'
import { Task, type Act } from '@reflex/tasks'
import { Autofix } from './autofix.ts'
import type { MessagesTaken, TooMany } from './messages-taken.ts'
import type { Done, ProblemNow, Refused } from './repairs.ts'
import { ReportAnswers } from './report-answers.ts'
import { ReportJoins } from './report-joins.ts'
import { isWords, REPORTED, ReportsRead } from './reports-read.ts'
import { Column, onlyRow, type Sql } from './sql.ts'
import { Tasks } from './tasks.ts'

const DAY = 86_400_000

/** For how long a picture is kept, and the words after the last of them (default). */
const PICTURE_FOR = 90 * DAY
const WORDS_FOR = 365 * DAY

/** What a person decides about a report: docs/specs/016-reports/reports.md, "Whose turn it is". */
export type ReportDecision = 'repair' | 'leave' | 'undo'

/** What a person tells its reporter by themselves. */
export type AnswerOfPerson = Parameters<typeof Task.toReporter>[0]

/** What came of handing one over. */
export type ReportTaken = {
  readonly number: number
  readonly isNew: boolean
  /** Whether it went onto the queue by itself. */
  readonly toTell: boolean
}

/** That one reporter sent as many as one may in a day. */
export type TooManyOfOne = { readonly tooMany: 'of one reporter' }

export type ReportActed = {
  readonly task: Task
  /** The version that its reporter waits for, when that did not come out yet. */
  readonly waitsFor?: string
  /** What it goes with from now on. */
  readonly joined?: GoesWith
}

/** What a report is to go with, and whether it told something that this did not. */
export type Joining = { readonly to: GoesWith; readonly isNew: boolean }

const DONE: Done = { done: true }

const refuse = (refused: string): Refused => ({ refused })

/** What people report, from their words to their stars. */
export const Reports = {
  in: (
    sql: Sql,
    messages: ReturnType<typeof MessagesTaken.in>,
    findProblem: (number: number) => Pick<ProblemNow, 'task' | 'standing'> | null,
  ) => {
    const [tasks, autofix, answers] = [Tasks.in(sql), Autofix.in(sql), ReportAnswers.in(sql)]
    const read = ReportsRead.in(sql)
    const { rowOf, isOf } = read
    const joins = ReportJoins.in(sql)
    const { tell, weigh } = joins

    /** What it can go with, or why it cannot: whatever went with something else leads there. */
    const joinable = (number: number, to: GoesWith): GoesWith | Refused => {
      if ('report' in to) {
        const lead = read.whole(to.report)
        if (lead === null) return refuse(`there is no report ${to.report}`)
        const last = lead.joined ?? to
        if ('report' in last && last.report === number) return refuse('that is the report itself')
        return last
      }
      const problem = findProblem(to.problem)
      if (problem === null) return refuse(`there is no problem ${to.problem}`)
      const { task, standing } = problem
      if (standing.state === 'back' || task === null || task.state !== 'repaired')
        return standing.state === 'closed' || standing.state === 'only counted'
          ? refuse('nobody is asked to repair that, so nobody would answer here')
          : to
      return refuse(`that is repaired in ${task.version}, so end this with that version`)
    }

    /** Lets it go with something. What was answered already answers this one too. */
    const join = (
      number: number,
      { to, isNew }: Joining,
      now: number,
    ): { readonly joined: GoesWith } | Refused => {
      if (!joins.isOpen(number)) return refuse('it was answered already')
      const joined = joinable(number, to)
      if ('refused' in joined) return joined

      joins.join(number, joined, isNew)
      const last = 'report' in joined ? answers.of(joined.report).at(-1) : undefined
      if (last !== undefined && 'report' in joined && !joins.isOpen(joined.report)) {
        const { words, version } = last
        tell(
          number,
          { words, version, points: joins.pointsOf(number, version) },
          { isAgain: false },
          now,
        )
      }
      return { joined }
    }

    const keepPicture = (
      { number, nth, source }: { number: number; nth: number; source: PictureTold['source'] },
      { type, bytes }: Picture,
      now: number,
    ): void => {
      sql.run(
        `INSERT INTO report_pictures (report, nth, at, type, source, bytes) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT DO UPDATE SET at = excluded.at, type = excluded.type, bytes = excluded.bytes`,
        number,
        nth,
        now,
        type,
        source,
        bytes,
      )
    }

    /** Lets the reports of whoever is signed in go to an agent, once each, as far as there is room today. */
    const sendOpen = (now: number): boolean => {
      if (autofix.since() === null) return false
      const room = autofix.room(now)
      const open = sql.run(
        `SELECT number FROM reports WHERE needs = 1 AND known = 1
          AND NOT EXISTS (SELECT 1 FROM tasks WHERE report = number)
          AND NOT EXISTS (SELECT 1 FROM answers WHERE report = number)
        ORDER BY number LIMIT ?`,
        room,
      )
      for (const row of open) tasks.putReport(Column.number(row, 'number'), true, now)
      return open.length > 0
    }

    /** Leaves nothing of these reports but what they earned, where that is to stay. */
    const remove = (numbers: readonly number[]): void => {
      for (const number of numbers) {
        sql.run(`DELETE FROM acts WHERE task IN (SELECT id FROM tasks WHERE report = ?)`, number)
        sql.run(`DELETE FROM tasks WHERE report = ?`, number)
        sql.run(`DELETE FROM report_pictures WHERE report = ?`, number)
        sql.run(`DELETE FROM answers WHERE report = ?`, number)
        for (const one of joins.ofReport(number)) joins.partFrom(one)
        sql.run(`DELETE FROM reports WHERE number = ?`, number)
      }
    }

    const mayCome = ({ reporter: { id, kind } }: Report, now: number): boolean => {
      const today = Day.begins(Day.of(new Date(now)))
      const row = onlyRow(
        sql.run(`SELECT count(*) AS n FROM reports WHERE reporter = ? AND at >= ?`, id, today),
      )
      return Column.number(row, 'n') < Report.mostInADay(kind)
    }

    const add = ({ picture, ...words }: Report, now: number): number => {
      const { id, version, reporter } = words
      const number = Column.number(
        onlyRow(
          sql.run(
            `INSERT INTO reports (id, at, changed, reporter, known, version, words)
            VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6) RETURNING number`,
            id,
            now,
            reporter.id,
            reporter.kind === 'account' ? 1 : 0,
            version,
            JSON.stringify(words),
          ),
        ),
        'number',
      )
      if (picture) keepPicture({ number, nth: REPORTED, source: picture.source }, picture, now)
      return number
    }

    /** A person saw to it, so no agent has to. */
    const offQueue = (kept: Parameters<typeof tasks.done>[0], now: number): void =>
      tasks.done(kept, { does: 'take back' }, { asks: 'report', state: 'taken back', at: now }, now)

    return {
      ...read,

      sendOpen,

      release: answers.release,

      /** Takes one that the project handed over. One that is here already is only pointed at. */
      take: (
        text: string,
        now: number,
        most: number,
      ): ReportTaken | Refused | TooMany | TooManyOfOne => {
        const reading = Report.read(text)
        if ('refused' in reading) return reading

        const { read: report } = reading
        const [there] = sql.run(`SELECT number FROM reports WHERE id = ?`, report.id)
        if (there !== undefined) {
          return { number: Column.number(there, 'number'), isNew: false, toTell: false }
        }
        const full = messages.isFull('with key', most, now)
        if (full !== null || !mayCome(report, now)) {
          messages.add('refused', 'with key', now)
          return full ?? { tooMany: 'of one reporter' }
        }
        return sql.whole(() => {
          messages.add('came', 'with key', now, Report.weight(report))
          const number = add(report, now)
          answers.release(now)
          return { number, isNew: true, toTell: sendOpen(now) }
        })
      },

      /** Takes what a reporter says of the last answer that they read, or gives null where nothing of theirs is. */
      star: (number: number, text: string, now: number): Done | Refused | null => {
        const reading = StarsTold.read(text)
        if ('refused' in reading) return reading

        const { of, given, words } = reading.read
        if (!isOf(number, of)) return null
        const last = answers.lastRead(number)
        if (last === null) return refuse('there is no answer yet')
        const { stars } = last
        if (stars?.given === given && stars.words === words) return DONE

        return sql.whole(() => {
          answers.star(number, last.nth, { given, words, at: now })
          // Whoever left it did not know this.
          sql.run(`UPDATE reports SET left_at = NULL WHERE number = ?`, number)
          // What it went with has ended, and only this one did not get what it asked for.
          if (joins.isOpen(number)) joins.partFrom(number)
          else weigh(number)
          return DONE
        })
      },

      /** Lets it go with a problem or with another report, as a person says. */
      join: (number: number, joining: Joining, now: number): Done | Refused =>
        sql.whole(() => {
          if (rowOf(number) === null) return refuse(`there is no report ${number}`)
          const kept = tasks.ofReport(number)
          if (kept?.task.state === 'in hand') return refuse('an agent has it')
          const outcome = join(number, joining, now)
          if ('refused' in outcome) return outcome
          if (kept?.task.state === 'waiting') offQueue(kept, now)
          return DONE
        }),

      /** Takes what a person tells its reporter, for which no agent has to do anything any more. */
      answer: (number: number, said: AnswerOfPerson, now: number): Done | Refused =>
        sql.whole(() => {
          if (rowOf(number) === null) return refuse(`there is no report ${number}`)
          const told = Task.toReporter({ ...said, words: said.words.trim() })
          if ('refused' in told) return told

          const kept = tasks.ofReport(number)
          if (kept?.task.state === 'in hand') return refuse('an agent has it')
          if (kept?.task.state === 'waiting') offQueue(kept, now)
          tell(number, told, { isAgain: true }, now)
          return DONE
        }),

      act: (
        number: number,
        { act, picture }: { readonly act: Act; readonly picture: Picture | null },
        now: number,
      ): ReportActed | Refused =>
        sql.whole(() => {
          if (rowOf(number) === null) return refuse(`there is no report ${number}`)
          const kept = tasks.ofReport(number)
          if (kept === null) return refuse('it is not on the queue')

          const outcome = Task.after(kept.task, act, now)
          if ('refused' in outcome) return outcome
          const { task } = outcome
          if (act.does === 'join') {
            const joining = join(number, { to: act.to, isNew: act.isNew }, now)
            if ('refused' in joining) return joining
            tasks.done(kept, act, task, now)
            return { task, joined: joining.joined }
          }
          tasks.done(kept, act, task, now)
          if (task.state !== 'told') return { task }

          if (task !== kept.task) {
            tell(number, task, { isAgain: kept.task.state === 'told' }, now)
          }
          const last = answers.of(number).at(-1)
          if (last !== undefined && picture !== null) {
            keepPicture({ number, nth: last.nth, source: 'uploaded' }, picture, now)
            for (const other of joins.ofReport(number)) {
              const nth = answers.of(other).length
              keepPicture({ number: other, nth, source: 'uploaded' }, picture, now)
            }
          }
          return last?.out === null && task.version !== null
            ? { task, waitsFor: task.version }
            : { task }
        }),

      decide: (number: number, decision: ReportDecision, now: number): Done | Refused =>
        sql.whole(() => {
          const row = rowOf(number)
          if (row === null) return refuse(`there is no report ${number}`)
          const kept = tasks.ofReport(number)
          const state = kept?.task.state

          if (decision === 'repair') {
            if (state === 'in hand') return refuse('an agent has it')
            sql.run(`UPDATE reports SET left_at = NULL WHERE number = ?`, number)
            weigh(number)
            if (state !== 'waiting') tasks.putReport(number, false, now)
            return DONE
          }
          if (decision === 'leave') {
            if (state === 'waiting' || state === 'in hand') return refuse('it is on the queue')
            sql.run(`UPDATE reports SET left_at = ? WHERE number = ?`, now, number)
            weigh(number)
            return DONE
          }
          if (row['joined'] !== null || row['problem'] !== null) {
            if (!joins.isOpen(number)) return refuse('it was answered already')
            joins.partFrom(number)
            return DONE
          }
          if (row['left_at'] !== null) {
            sql.run(`UPDATE reports SET left_at = NULL WHERE number = ?`, number)
            weigh(number)
            return DONE
          }
          if (kept === null) return refuse('nobody decided about it')
          const outcome = Task.after(kept.task, { does: 'take back' }, now)
          if ('refused' in outcome) return outcome
          tasks.done(kept, { does: 'take back' }, outcome.task, now)
          return DONE
        }),

      /** Leaves nothing of one reporter. */
      forgetReporter: (reporter: string): Done =>
        sql.whole(() => {
          const rows = sql.run(`SELECT number FROM reports WHERE reporter = ?`, reporter)
          remove(rows.map((row) => Column.number(row, 'number')))
          sql.run(`DELETE FROM report_points WHERE reporter = ?`, reporter)
          return DONE
        }),

      /** Forgets the pictures and the words whose time is over. What they earned stays. */
      forget: (now: number): void => {
        sql.run(`DELETE FROM report_pictures WHERE at < ?`, now - PICTURE_FOR)
        const old = sql.run(`SELECT * FROM reports WHERE changed < ?`, now - WORDS_FOR)
        for (const row of old) {
          const number = Column.number(row, 'number')
          const points = Answer.points(answers.of(number))
          if (points === 0) continue
          sql.run(
            `INSERT INTO report_points (reporter, kind, points) VALUES (?, ?, ?)
            ON CONFLICT DO UPDATE SET points = points + excluded.points`,
            Column.text(row, 'reporter'),
            Column.json(row, 'words', isWords).kind,
            points,
          )
        }
        remove(old.map((row) => Column.number(row, 'number')))
      },

      /** When the next of them has to go, or null when nothing is here. */
      nextToGo: (): number | null => {
        const row = onlyRow(
          sql.run(
            `SELECT (SELECT min(at) FROM report_pictures) AS picture,
              (SELECT min(changed) FROM reports) AS words`,
          ),
        )
        const [picture, words] = [Column.orNull(row, 'picture'), Column.orNull(row, 'words')]
        const ends = [picture && picture + PICTURE_FOR, words && words + WORDS_FOR].filter(
          (moment) => moment !== null,
        )
        return ends.length === 0 ? null : Math.min(...ends)
      },
    }
  },
} as const
