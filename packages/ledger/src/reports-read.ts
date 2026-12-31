import {
  Answer,
  type GoesWith,
  type Picture,
  type PictureTold,
  type Report,
  type Stands,
} from '@reflex/reports'
import { Task } from '@reflex/tasks'
import { History, type Happening } from './history.ts'
import { ReportAnswers, type AnswerKept } from './report-answers.ts'
import { ReportJoins } from './report-joins.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'
import { Tasks } from './tasks.ts'

/** How many of one reporter are told at once (default). */
const MOST_AT_ONCE = 200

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
  /** What it goes with, or null when it stands alone. */
  readonly joined: GoesWith | null
}

/** Another report of the same thing, as a line tells it. */
export type ReportAlike = Pick<Report, 'title' | 'reporter'> & { readonly number: number }

/** The same with what was done about it, and the newest version that anybody has. */
export type ReportLookedAt = {
  readonly report: ReportWhole
  readonly history: readonly Happening[]
  readonly newest: string | null
  /** The reports that go with it, whose reporters read the same answer. */
  readonly others: readonly ReportAlike[]
  /** An open problem whose known sentence is in its errors, or null. Nobody joined them yet. */
  readonly mayGoWith: number | null
}

/** Whether a report needs somebody, or how it stands on the queue. */
export type ReportState = 'asking' | 'waiting' | 'in hand'

/** How many are there by how they stand, with the first of them. */
export type ReportsInNews = {
  readonly [state in ReportState]: {
    readonly all: number
    readonly first: readonly ReportWhole[]
  }
}

/** What is asked of the list of all reports. */
export type ReportsAsked = {
  /** All of these have to stand in it. */
  readonly words: readonly string[]
  /** Only those before this number, for whoever reads on. */
  readonly before: number | null
  readonly most: number
}

export type ReportsListed = {
  /** How many there are by these words. */
  readonly all: number
  readonly reports: readonly ReportWhole[]
  readonly hasMore: boolean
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

export const isWords = (value: object): value is Words => 'reporter' in value && 'title' in value

const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
const SOURCES = ['captured', 'uploaded'] as const

/** All that a report can be found by, in small letters. */
const CALLED = `lower(number || ' ' || (words ->> 'title') || ' ' || coalesce(words ->> 'details', '')
  || ' ' || (words -> 'reporter' ->> 'name'))`

const isoOf = (moment: number): string => new Date(moment).toISOString()

/** Which picture is that of the reporter: those of the answers count from 1. */
export const REPORTED = 0

const joinedIn = (row: Row): GoesWith | null => {
  const [report, problem] = [Column.orNull(row, 'joined'), Column.orNull(row, 'problem')]
  if (report !== null) return { report }
  return problem === null ? null : { problem }
}

/** What was reported, as its makers and its reporter read it: docs/specs/016-reports/reports.md. */
export const ReportsRead = {
  in: (sql: Sql) => {
    const [tasks, answers, joins] = [Tasks.in(sql), ReportAnswers.in(sql), ReportJoins.in(sql)]

    /** Whether an agent has it, or what it goes with. */
    const isInHand = (task: Task | null, joined: GoesWith | null): boolean => {
      if (joined === null) return task?.state === 'in hand'
      const its = 'report' in joined ? tasks.ofReport(joined.report) : tasks.current(joined.problem)
      return its?.task.state === 'in hand'
    }

    const rowOf = (number: number): Row | null =>
      sql.run(`SELECT * FROM reports WHERE number = ?`, number)[0] ?? null

    const isOf = (number: number, reporter: string): boolean =>
      rowOf(number)?.['reporter'] === reporter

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

    const wholeOf = (row: Row): ReportWhole => {
      const number = Column.number(row, 'number')
      const its = answers.of(number)
      const task = tasks.ofReport(number)?.task ?? null
      const joined = joinedIn(row)
      const pictures = picturesOf(`report = ?`, number)
      return {
        ...Column.json(row, 'words', isWords),
        number,
        at: Column.number(row, 'at'),
        changed: Column.number(row, 'changed'),
        stands: Answer.stands(its, isInHand(task, joined)),
        isSettled: Answer.isSettled(its),
        points: Answer.points(its),
        picture: pictures.get(`${number} ${REPORTED}`) ?? null,
        answers: its.map((one) => ({ ...one, hasPicture: pictures.has(`${number} ${one.nth}`) })),
        task,
        isLeft: row['left_at'] !== null,
        joined,
      }
    }

    const wholeAt = (number: number): ReportWhole | null => {
      const row = rowOf(number)
      return row && wholeOf(row)
    }

    const firstOf = (numbers: readonly number[], most: number) => ({
      all: numbers.length,
      first: numbers
        .slice(0, most)
        .map(wholeAt)
        .filter((one) => one !== null),
    })

    const alikeAt = (numbers: readonly number[]): readonly ReportAlike[] =>
      numbers.map((number) => {
        const { title, reporter } = Column.json(
          onlyRow(sql.run(`SELECT words FROM reports WHERE number = ?`, number)),
          'words',
          isWords,
        )
        return { number, title, reporter }
      })

    return {
      /** Who wrote about a problem, the first one first. */
      about: (problem: number): readonly ReportAlike[] => alikeAt(joins.ofProblem(problem)),

      rowOf,

      isOf,

      whole: wholeAt,

      lookedAt: (number: number): Omit<ReportLookedAt, 'mayGoWith'> | null => {
        const report = wholeAt(number)
        return (
          report && {
            report,
            history: History.ofReport(sql, number),
            newest: answers.newest(),
            others: alikeAt(joins.ofReport(number)),
          }
        )
      },

      /** What needs somebody, with what an agent asks first, then what came back, then the newest. */
      inNews: (most: number): ReportsInNews => {
        const queue = tasks.openReports()
        const isOpen = new Set(queue.map(({ report }) => report))
        const byState = Map.groupBy(queue, ({ task }) =>
          Task.isAsking(task) ? 'asking' : task.state,
        )
        const queued = (state: ReportState): number[] =>
          (byState.get(state) ?? []).map(({ report }) => report)
        const needing = sql
          .run(
            `SELECT number, EXISTS (SELECT 1 FROM answers WHERE report = number) AS came_back
            FROM reports WHERE needs = 1 ORDER BY came_back DESC, number DESC`,
          )
          .map((row) => Column.number(row, 'number'))
          .filter((number) => !isOpen.has(number))
        return {
          asking: firstOf([...queued('asking'), ...needing], most),
          waiting: firstOf(queued('waiting'), most),
          'in hand': firstOf(queued('in hand'), most),
        }
      },

      /** How many are kept. */
      count: (): number =>
        Column.number(onlyRow(sql.run(`SELECT count(*) AS n FROM reports`)), 'n'),

      /** All reports by some words, the newest first. */
      list: ({ words, before, most }: ReportsAsked): ReportsListed => {
        const found = words.map(() => ` AND instr(${CALLED}, ?) > 0`).join('')
        const sought = words.map((word) => word.toLowerCase())
        const all = Column.number(
          onlyRow(sql.run(`SELECT count(*) AS n FROM reports WHERE true${found}`, ...sought)),
          'n',
        )
        const rows = sql.run(
          `SELECT * FROM reports WHERE number < ?${found} ORDER BY number DESC LIMIT ?`,
          before ?? Number.MAX_SAFE_INTEGER,
          ...sought,
          most + 1,
        )
        return { all, reports: rows.slice(0, most).map(wholeOf), hasMore: rows.length > most }
      },

      /** What one reporter reads of all that they wrote, the newest first. `by` says who answers them. */
      seenBy: (reporter: string, by: string): ReportsSeen => {
        const its = answers.toReporter(reporter)
        const inHand = tasks.inHandOf(reporter)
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

      /** Every report whose task is open. */
      queued: (): readonly QueuedReport[] =>
        tasks.openReports().map(({ report, task }) => {
          const row = onlyRow(sql.run(`SELECT words, at FROM reports WHERE number = ?`, report))
          const { kind, title } = Column.json(row, 'words', isWords)
          return { number: report, kind, title, at: Column.number(row, 'at'), task }
        }),
    }
  },
} as const
