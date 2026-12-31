import { Version } from '@reflex/problems'
import { Answer, type Stars } from '@reflex/reports'
import type { ToReporter } from '@reflex/tasks'
import { Column, type Row, type Sql } from './sql.ts'

/** What a reporter was told, and what they said of it. */
export type AnswerKept = ToReporter & {
  /** Which of the answers to its report it is, from 1. */
  readonly nth: number
  readonly at: number
  /** Since when the reporter can read it, or null while its version did not come out. */
  readonly out: number | null
  readonly stars: Stars | null
  /** When an error of its problem came in spite of it, or null. */
  readonly undone: number | null
}

const textOrNull = (row: Row, column: string): string | null =>
  row[column] === null ? null : Column.text(row, column)

const starsIn = (row: Row): Stars | null => {
  const [given, at] = [Column.orNull(row, 'stars'), Column.orNull(row, 'starred')]
  return given === null || at === null ? null : { given, words: textOrNull(row, 'said'), at }
}

const answerIn = (row: Row): AnswerKept => ({
  nth: Column.number(row, 'nth'),
  at: Column.number(row, 'at'),
  out: Column.orNull(row, 'out'),
  words: Column.text(row, 'words'),
  version: textOrNull(row, 'version'),
  points: Column.number(row, 'points'),
  stars: starsIn(row),
  undone: Column.orNull(row, 'undone'),
})

/** What reporters are told: docs/specs/016-reports/reports.md, "The answer". */
export const ReportAnswers = {
  in: (sql: Sql) => {
    const changed = (report: number, now: number): void => {
      sql.run(`UPDATE reports SET changed = ? WHERE number = ?`, now, report)
    }

    /** Whether anybody has this version, or one that came out since the answer was written. */
    const outBy = (): ((version: string, answered: number) => boolean) => {
      const heard = sql
        .run(
          `SELECT name, min(came_out) AS came_out FROM versions
          WHERE place IN ('machine', 'browser', 'server') AND heard > 0 GROUP BY name`,
        )
        .map((row) => ({
          name: Column.text(row, 'name'),
          cameOut: Column.number(row, 'came_out'),
        }))
      // A page can stay open for days, so what somebody reports from tells of that version alone.
      const reported = new Set(
        sql.run(`SELECT DISTINCT version FROM reports`).map((row) => row['version']),
      )
      return (name, cameOut) =>
        reported.has(name) || heard.some((one) => Version.holds(one, { name, cameOut }))
    }

    /** Lets a reporter read each answer whose version is out by now. */
    const release = (now: number): void => {
      const waiting = sql.run(`SELECT report, nth, version, at FROM answers WHERE out IS NULL`)
      if (waiting.length === 0) return

      const isOut = outBy()
      for (const row of waiting) {
        if (!isOut(Column.text(row, 'version'), Column.number(row, 'at'))) continue
        const report = Column.number(row, 'report')
        sql.run(
          `UPDATE answers SET out = ? WHERE report = ? AND nth = ?`,
          now,
          report,
          Column.number(row, 'nth'),
        )
        changed(report, now)
      }
    }

    const of = (report: number): readonly AnswerKept[] =>
      sql.run(`SELECT * FROM answers WHERE report = ? ORDER BY nth`, report).map(answerIn)

    return {
      of,

      release,

      /** The version that anybody has and that came out last, or null of a project that tells none. */
      newest: (): string | null => {
        const [row] = sql.run(
          `SELECT name FROM versions
          WHERE place IN ('machine', 'browser', 'server') AND heard > 0
          ORDER BY came_out DESC, name DESC LIMIT 1`,
        )
        return row === undefined ? null : Column.text(row, 'name')
      },

      /** All answers to the reports of one reporter, by the number of the report. */
      toReporter: (reporter: string): ReadonlyMap<number, readonly AnswerKept[]> => {
        const rows = sql.run(
          `SELECT answers.* FROM reports JOIN answers ON report = number
          WHERE reporter = ? ORDER BY report, nth`,
          reporter,
        )
        const byReport = Map.groupBy(rows, (row) => Column.number(row, 'report'))
        return new Map([...byReport].map(([report, its]) => [report, its.map(answerIn)]))
      },

      /** Adds one after those that are there, and gives which one it is. */
      add: (report: number, { words, version, points }: ToReporter, now: number): number => {
        const nth = of(report).length + 1
        sql.run(
          `INSERT INTO answers (report, nth, at, out, words, version, points)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
          report,
          nth,
          now,
          version === null ? now : null,
          words,
          version,
          points,
        )
        changed(report, now)
        release(now)
        return nth
      },

      /** The same words by another version, or for other points. Whoever read them already keeps them. */
      correct: (
        report: number,
        nth: number,
        { version, points }: ToReporter,
        now: number,
      ): void => {
        sql.run(
          `UPDATE answers SET version = ?, points = ? WHERE report = ? AND nth = ?`,
          version,
          points,
          report,
          nth,
        )
        release(now)
      },

      star: (report: number, nth: number, { given, words, at }: Stars): void => {
        sql.run(
          `UPDATE answers SET stars = ?, said = ?, starred = ?, undone = NULL WHERE report = ? AND nth = ?`,
          given,
          words,
          at,
          report,
          nth,
        )
        changed(report, at)
      },

      /** Notes that the last one did not hold. */
      undo: (report: number, now: number): void => {
        sql.run(
          `UPDATE answers SET undone = ?1 WHERE report = ?2
            AND nth = (SELECT max(nth) FROM answers WHERE report = ?2)`,
          now,
          report,
        )
        changed(report, now)
      },

      /** The one that the reporter read last, or null before the first. */
      lastRead: (report: number): AnswerKept | null =>
        of(report).findLast(({ out }) => out !== null) ?? null,

      points: Answer.points,
    }
  },
} as const
