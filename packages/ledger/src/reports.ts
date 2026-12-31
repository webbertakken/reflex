import { Day } from '@reflex/counting'
import {
  Answer,
  Report,
  StarsTold,
  type Picture,
  type PictureTold,
  type Stands,
} from '@reflex/reports'
import { Task, type Act } from '@reflex/tasks'
import { Autofix } from './autofix.ts'
import type { MessagesTaken, TooMany } from './messages-taken.ts'
import type { Done, Refused } from './repairs.ts'
import { ReportAnswers, type AnswerKept } from './report-answers.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'
import { Tasks } from './tasks.ts'

const DAY = 86_400_000

/** For how long a picture is kept, and the words after the last of them (default). */
const PICTURE_FOR = 90 * DAY
const WORDS_FOR = 365 * DAY

/** How many of one reporter are told at once (default). */
const MOST_AT_ONCE = 200

/** What a person decides about a report: docs/specs/016-reports/reports.md, "Whose turn it is". */
export type ReportDecision = 'repair' | 'leave' | 'undo'

/** All that was reported but its picture. */
type Words = Omit<Report, 'picture'>

export type ReportWhole = Words & {
  readonly number: number
  readonly at: number
  readonly changed: number
  readonly stands: Stands
  /** Whether its reporter said that it is as it should be. */
  readonly isSettled: boolean
  readonly points: number
  /** Whether its picture is still here, and whether the page took it of itself. */
  readonly picture: PictureTold['source'] | null
  readonly answers: readonly (AnswerKept & { readonly hasPicture: boolean })[]
  /** The task that asks for its end, or null when there is none. */
  readonly task: Task | null
  /** Whether a person chose to leave it. */
  readonly isLeft: boolean
}

/** What its reporter reads of a report. */
export type ReportSeen = Pick<Report, 'id' | 'kind' | 'title' | 'details'> & {
  readonly number: number
  readonly at: string
  readonly stands: Stands
  readonly changed: string
  readonly hasPicture: boolean
  readonly answers: readonly {
    readonly by: string
    readonly words: string
    readonly at: string
    readonly hasPicture: boolean
  }[]
  readonly stars: {
    readonly given: number
    readonly words: string | null
    readonly at: string
  } | null
  readonly points: number
}

export type ReportsSeen = {
  readonly points: { readonly all: number; readonly bug: number; readonly idea: number }
  readonly reports: readonly ReportSeen[]
}

/** A report whose task is open. */
export type QueuedReport = Pick<Report, 'kind' | 'title'> & {
  readonly number: number
  readonly at: number
  readonly task: Task
}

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
}

const DONE: Done = { done: true }

const refuse = (refused: string): Refused => ({ refused })

const isWords = (value: object): value is Words => 'reporter' in value && 'title' in value

const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
const SOURCES = ['captured', 'uploaded'] as const

const isoOf = (moment: number): string => new Date(moment).toISOString()

const REPORTED = 0

/** What people report, from their words to their stars. */
export const Reports = {
  in: (sql: Sql, messages: ReturnType<typeof MessagesTaken.in>) => {
    const [tasks, autofix, answers] = [Tasks.in(sql), Autofix.in(sql), ReportAnswers.in(sql)]

    const rowOf = (number: number): Row | null =>
      sql.run(`SELECT * FROM reports WHERE number = ?`, number)[0] ?? null

    const isOf = (number: number, reporter: string): boolean =>
      rowOf(number)?.['reporter'] === reporter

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

    /** Which pictures of some reports are here, as in `12 0` for that of the reporter and `12 1` for that of an answer. */
    const picturesOf = (
      where: string,
      value: string | number,
    ): ReadonlyMap<string, (typeof SOURCES)[number]> =>
      new Map(
        sql
          .run(`SELECT report, nth, source FROM report_pictures WHERE ${where}`, value)
          .map((row) => [
            `${Column.number(row, 'report')} ${Column.number(row, 'nth')}`,
            Column.oneOf(row, 'source', SOURCES),
          ]),
      )

    /** Lets the reports of whoever is signed in go to an agent, once each, as far as there is room today. */
    const sendOpen = (now: number): boolean => {
      if (autofix.since() === null) return false
      const room = autofix.room(now)
      const open = sql.run(
        `SELECT number FROM reports WHERE known = 1 AND left_at IS NULL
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

    const wholeOf = (row: Row): ReportWhole => {
      const number = Column.number(row, 'number')
      const its = answers.of(number)
      const task = tasks.ofReport(number)?.task ?? null
      const pictures = picturesOf(`report = ?`, number)
      return {
        ...Column.json(row, 'words', isWords),
        number,
        at: Column.number(row, 'at'),
        changed: Column.number(row, 'changed'),
        stands: Answer.stands(its, task?.state === 'in hand'),
        isSettled: Answer.isSettled(its),
        points: Answer.points(its),
        picture: pictures.get(`${number} ${REPORTED}`) ?? null,
        answers: its.map((one) => ({ ...one, hasPicture: pictures.has(`${number} ${one.nth}`) })),
        task,
        isLeft: row['left_at'] !== null,
      }
    }

    /** Notes the end of a report for whoever wrote it. */
    const tell = (
      number: number,
      before: Task,
      ended: Extract<Task, { readonly state: 'told' }>,
      now: number,
    ): void => {
      const last = answers.of(number).at(-1)
      const isCorrected = before.state === 'told' && last?.words === ended.words
      if (isCorrected) answers.correct(number, last.nth, ended, now)
      else answers.add(number, ended, now)
    }

    return {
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

      whole: (number: number): ReportWhole | null => {
        const row = rowOf(number)
        return row && wholeOf(row)
      },

      /** What one reporter reads of all that they wrote, the newest first. `by` says who answers them. */
      seenBy: (reporter: string, by: string): ReportsSeen => {
        const its = answers.toReporter(reporter)
        const inHand = new Set(
          tasks
            .openReports()
            .flatMap(({ report, task }) => (task.state === 'in hand' ? [report] : [])),
        )
        const mine = `report IN (SELECT number FROM reports WHERE reporter = ?)`
        const pictures = picturesOf(mine, reporter)
        const points = { bug: 0, idea: 0 }
        for (const row of sql.run(
          `SELECT kind, points FROM report_points WHERE reporter = ?`,
          reporter,
        ))
          points[Column.oneOf(row, 'kind', ['bug', 'idea'])] += Column.number(row, 'points')

        const reports = sql
          .run(`SELECT * FROM reports WHERE reporter = ? ORDER BY number DESC`, reporter)
          .map((row): ReportSeen => {
            const number = Column.number(row, 'number')
            const { id, kind, title, details } = Column.json(row, 'words', isWords)
            const all = its.get(number) ?? []
            const read = all.flatMap(({ nth, words, out }) =>
              out === null
                ? []
                : [{ by, words, at: isoOf(out), hasPicture: pictures.has(`${number} ${nth}`) }],
            )
            const stars = all.findLast(({ out }) => out !== null)?.stars ?? null
            const earned = Answer.points(all)
            points[kind] += earned
            return {
              number,
              id,
              kind,
              title,
              details,
              at: isoOf(Column.number(row, 'at')),
              stands: Answer.stands(all, inHand.has(number)),
              changed: isoOf(Column.number(row, 'changed')),
              hasPicture: pictures.has(`${number} ${REPORTED}`),
              answers: read,
              stars: stars && { ...stars, at: isoOf(stars.at) },
              points: earned,
            }
          })
        return {
          points: { all: points.bug + points.idea, ...points },
          reports: reports.slice(0, MOST_AT_ONCE),
        }
      },

      /** How many reports of theirs were answered since. */
      newsFor: (reporter: string, since: number): number =>
        Column.number(
          onlyRow(
            sql.run(
              `SELECT count(DISTINCT report) AS n FROM reports JOIN answers ON report = number
              WHERE reporter = ? AND out > ?`,
              reporter,
              since,
            ),
          ),
          'n',
        ),

      /** The picture of a report, or of one of its answers by which that is. A reporter sees theirs alone. */
      picture: (number: number, nth: number, reporter: string | null): Picture | null => {
        if (reporter !== null) {
          if (!isOf(number, reporter)) return null
          const answer = answers.of(number).find((one) => one.nth === nth)
          if (nth !== REPORTED && (answer?.out ?? null) === null) return null
        }
        const [row] = sql.run(
          `SELECT type, bytes FROM report_pictures WHERE report = ? AND nth = ?`,
          number,
          nth,
        )
        return row === undefined
          ? null
          : { type: Column.oneOf(row, 'type', PICTURE_TYPES), bytes: Column.bytes(row, 'bytes') }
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
          return DONE
        })
      },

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
          tasks.done(kept, act, task, now)
          if (task.state !== 'told') return { task }

          if (task !== kept.task) tell(number, kept.task, task, now)
          const last = answers.of(number).at(-1)
          if (last !== undefined && picture !== null) {
            keepPicture({ number, nth: last.nth, source: 'uploaded' }, picture, now)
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
            if (state !== 'waiting') tasks.putReport(number, false, now)
            return DONE
          }
          if (decision === 'leave') {
            if (state === 'waiting' || state === 'in hand') return refuse('it is on the queue')
            sql.run(`UPDATE reports SET left_at = ? WHERE number = ?`, now, number)
            return DONE
          }
          if (row['left_at'] !== null) {
            sql.run(`UPDATE reports SET left_at = NULL WHERE number = ?`, number)
            return DONE
          }
          if (kept === null) return refuse('nobody decided about it')
          const outcome = Task.after(kept.task, { does: 'take back' }, now)
          if ('refused' in outcome) return outcome
          tasks.done(kept, { does: 'take back' }, outcome.task, now)
          return DONE
        }),

      /** Every report whose task is open. */
      queued: (): readonly QueuedReport[] =>
        tasks.openReports().map(({ report, task }) => {
          const row = onlyRow(sql.run(`SELECT words, at FROM reports WHERE number = ?`, report))
          const { kind, title } = Column.json(row, 'words', isWords)
          return { number: report, kind, title, at: Column.number(row, 'at'), task }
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
