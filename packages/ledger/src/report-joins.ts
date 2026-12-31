import { Answer, type GoesWith } from '@reflex/reports'
import type { ToReporter } from '@reflex/tasks'
import { ReportAnswers } from './report-answers.ts'
import { Column, onlyRow, type Sql } from './sql.ts'

const numbersIn = (rows: ReturnType<Sql['run']>): readonly number[] =>
  rows.map((row) => Column.number(row, 'number'))

/** Reports that go with a problem or with another report: docs/specs/016-reports/reports.md, "A report and its problem". */
export const ReportJoins = {
  in: (sql: Sql) => {
    const answers = ReportAnswers.in(sql)

    const standsAlone = (number: number) => Answer.stands(answers.of(number), false)

    const isOpen = (number: number): boolean => ['received', 'back'].includes(standsAlone(number))

    /** Whether a person or an agent has to see to it, but for what is on the queue: that is asked of its task. */
    const weigh = (number: number): void => {
      sql.run(
        `UPDATE reports SET needs = left_at IS NULL AND joined IS NULL AND problem IS NULL AND ?
        WHERE number = ?`,
        isOpen(number) ? 1 : 0,
        number,
      )
    }

    const ofProblem = (problem: number): readonly number[] =>
      numbersIn(sql.run(`SELECT number FROM reports WHERE problem = ? ORDER BY number`, problem))

    const ofReport = (lead: number): readonly number[] =>
      numbersIn(sql.run(`SELECT number FROM reports WHERE joined = ? ORDER BY number`, lead))

    const partFrom = (number: number): void => {
      sql.run(
        `UPDATE reports SET joined = NULL, problem = NULL, is_new = 0 WHERE number = ?`,
        number,
      )
      weigh(number)
    }

    /** One that goes with another earns a point only where it told something new. */
    const pointsOf = (number: number, version: string | null): number =>
      version === null
        ? 0
        : Column.number(
            onlyRow(sql.run(`SELECT is_new FROM reports WHERE number = ?`, number)),
            'is_new',
          )

    /**
     * Tells whoever wrote it, and whoever wrote what goes with it. The same words with another version
     * correct what was said before, unless an error came in spite of that.
     */
    const tell = (
      number: number,
      told: ToReporter,
      { isAgain }: { readonly isAgain: boolean },
      now: number,
    ): void => {
      const last = answers.of(number).at(-1)
      if (isAgain && last?.undone === null && last.words === told.words)
        answers.correct(number, last.nth, told, now)
      else answers.add(number, told, now)
      sql.run(`UPDATE reports SET left_at = NULL WHERE number = ?`, number)
      weigh(number)
      tellAll(ofReport(number), told, now)
    }

    const tellAll = (
      numbers: readonly number[],
      { words, version }: Omit<ToReporter, 'points'>,
      now: number,
    ): void => {
      for (const number of numbers) {
        tell(number, { words, version, points: pointsOf(number, version) }, { isAgain: true }, now)
      }
    }

    return {
      weigh,
      isOpen,
      ofProblem,
      ofReport,
      partFrom,
      tell,

      countOf: (problem: number): number =>
        Column.number(
          onlyRow(sql.run(`SELECT count(*) AS n FROM reports WHERE problem = ?`, problem)),
          'n',
        ),

      /** Lets a report go with something, and all that went with it as well. */
      join: (number: number, to: GoesWith, isNew: boolean): void => {
        const [report, problem] = 'report' in to ? [to.report, null] : [null, to.problem]
        sql.run(
          `UPDATE reports SET joined = ?, problem = ?, is_new = ?, left_at = NULL WHERE number = ?`,
          report,
          problem,
          isNew ? 1 : 0,
          number,
        )
        sql.run(
          `UPDATE reports SET joined = ?, problem = ? WHERE joined = ?`,
          report,
          problem,
          number,
        )
        for (const one of [
          number,
          ...('report' in to ? ofReport(to.report) : ofProblem(to.problem)),
        ])
          weigh(one)
      },

      /** What a report earns by an answer that holds for what it goes with. */
      pointsOf,

      /** Whether somebody who wrote about a problem has yet to hear what became of it. */
      hasToTell: (problem: number): boolean => ofProblem(problem).some(isOpen),

      /** Answers everybody who wrote about a problem. Without words those of before are for this version. */
      tellOf: (
        problem: number,
        { words, version }: { readonly words: string | null; readonly version: string },
        now: number,
      ): void => {
        for (const number of ofProblem(problem)) {
          const those = words === null ? answers.of(number).slice(-1) : [{ words }]
          for (const said of those) tellAll([number], { words: said.words, version }, now)
        }
      },

      /** An error came in spite of its repair, so nobody who wrote about it was told the truth. */
      comeBack: (problem: number, now: number): void => {
        for (const number of ofProblem(problem)) answers.undo(number, now)
      },

      /** Nobody is asked to repair it any more, so whoever still waits needs somebody again. */
      letGo: (problem: number): void => {
        for (const number of ofProblem(problem).filter(isOpen)) partFrom(number)
      },
    }
  },
} as const
