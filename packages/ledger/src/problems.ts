import type { Place, Vocabulary } from '@reflex/messages'
import { Problem, type InVersion, type KnownSentence } from '@reflex/problems'
import type { InHour } from './course-of-moments.ts'
import { MEASURED, MeasuredProblems, type MeasuredWhole } from './measured-problems.ts'
import { NOTHING, sentenceIn, type MetError } from './met-errors.ts'
import { Pauses } from './pauses.ts'
import { Spots, type SpotOfErrors } from './spots.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

export type RanOn = {
  readonly platform: string
  readonly version: string | null
  readonly errors: number
}

/** A page of a site, as its vocabulary has it, and how many errors came there. */
export type PageOfErrors = { readonly page: string; readonly errors: number }

/** All that is known of a problem. */
export type ProblemKept = {
  readonly number: number
  readonly place: Place | typeof MEASURED
  /** What a run was doing, or the group of what the makers measured. */
  readonly step: string
  /** What its makers call the step, or null when they do not. */
  readonly called: string | null
  /** What somebody cannot do when it goes wrong there, by its makers' word, or null. */
  readonly harm: string | null
  /** Whether its errors come in no run that is counted, by its makers' word, as in a job of a server. */
  readonly isOutsideRuns?: true
  /** The file of the makers that tells an unknown error of a browser apart, or null. */
  readonly file: string | null
  /** What was measured, where no error told it; else null. */
  readonly measured: MeasuredWhole | null
  /** Null for an unknown error. */
  readonly sentence: KnownSentence | null
  /** When its first error came. */
  readonly first: number
  /** Whether a person chose not to have it repaired. */
  readonly onlyCounted: boolean
  readonly errors: number
  /** How it fared since then in every version that spoke, in the order in which they came out. */
  readonly versions: readonly InVersion[]
  /** The longest that none of its errors came before another one did, where that ever was. */
  readonly pause?: number
  /** What it ran on, the most common first. */
  readonly ranOn: readonly RanOn[]
  /** Where in the makers' own code it arose, the most common first. */
  readonly spots: readonly SpotOfErrors[]
  /** The pages of a site on which its errors came, the most common first. */
  readonly pages: readonly PageOfErrors[]
}

/** What a problem says of itself, and when it began. */
/** In which hours the errors of a problem came, and on which pages it was ever met, the most met first. */
export type ErrorsOfHours = AboutProblem &
  Pick<ProblemKept, 'number'> & {
    readonly pages: readonly string[]
    readonly hours: readonly InHour[]
  }

export type ProblemBegun = AboutProblem & Pick<ProblemKept, 'number' | 'first'>

/** What tells a problem from every other one. */
export type AboutProblem = Pick<
  ProblemKept,
  'place' | 'step' | 'called' | 'harm' | 'file' | 'sentence'
>

type Since = Pick<ProblemKept, 'number' | 'first'> & { readonly place: Place }

const PLACES = ['machine', 'browser', 'server', MEASURED] as const

/** What the makers call the step of a problem, or nothing. A file or a group has no such name. */
const CALLED = `coalesce((SELECT name FROM steps_called WHERE steps_called.step = problems.step), '')
  AS called`

const HARM = `coalesce((SELECT harm FROM steps_called WHERE steps_called.step = problems.step), '')
  AS harm`

const OUTSIDE_RUNS = `(SELECT outside_runs FROM steps_called WHERE steps_called.step = problems.step)
  AS outside_runs`

/** A test that ran says nothing of how long a version did without an error. */
const NOT_ONLY_TESTED = `NOT (test > 0 AND person + pipeline + agent = 0)`

/** From when until when a version told something in a place since the first error. */
const TOLD = `, max(came_out, ?3, (SELECT min(began) FROM runs
    WHERE runs.place = ?2 AND version = name AND ${NOT_ONLY_TESTED})) AS told_from,
  (SELECT last FROM runs
    WHERE runs.place = ?2 AND version = name AND ${NOT_ONLY_TESTED}
    ORDER BY began DESC LIMIT 1) AS told_to`

/** From when until when a version told something, or nothing where that was a test alone. */
const toldIn = (row: Row): Pick<InVersion, 'told'> => {
  const from = Column.orNull(row, 'told_from')
  return from === null ? {} : { told: { from, to: Column.number(row, 'told_to') } }
}

export const Problems = {
  in: (sql: Sql, vocabulary: Pick<Vocabulary, 'sentences'>) => {
    const sentenceOfWords = sentenceIn(vocabulary)
    const measuredProblems = MeasuredProblems.in(sql)

    /** What a problem says: the words of its errors, or how far a group is over its budget. */
    const sentenceOf = (row: Row): KnownSentence | null =>
      row['place'] === MEASURED
        ? measuredProblems.sentence(Column.text(row, 'step'))
        : sentenceOfWords(Column.text(row, 'words'))

    const aboutOf = (row: Row): AboutProblem => ({
      place: Column.oneOf(row, 'place', PLACES),
      step: Column.text(row, 'step'),
      called: Column.text(row, 'called') || null,
      harm: Column.text(row, 'harm') || null,
      file: Column.text(row, 'file') || null,
      sentence: sentenceOf(row),
    })

    const versionsSince = ({ number, place, first }: Since): InVersion[] =>
      sql
        .run(
          `SELECT name, came_out,
            coalesce((SELECT came FROM errors WHERE problem = ?1 AND version = name
              ORDER BY began DESC LIMIT 1), 0) AS errors,
            coalesce((SELECT person + pipeline + agent FROM runs
              WHERE runs.place = ?2 AND version = name ORDER BY began DESC LIMIT 1), 0)
            - coalesce((SELECT person + pipeline + agent FROM runs
              WHERE runs.place = ?2 AND version = name AND began < ?3
              ORDER BY began DESC LIMIT 1), 0) AS runs
            ${place === 'server' ? TOLD : ''}
          FROM versions WHERE versions.place = ?2 AND heard >= ?3 ORDER BY came_out, name`,
          number,
          place,
          first,
        )
        .map((row) => ({
          version: { name: Column.text(row, 'name'), cameOut: Column.number(row, 'came_out') },
          errors: Column.number(row, 'errors'),
          runs: Column.number(row, 'runs'),
          ...(place === 'server' ? toldIn(row) : {}),
        }))

    const spots = Spots.in(sql)

    const ranOn = (number: number): RanOn[] =>
      sql
        .run(
          `SELECT platform, version, came FROM ran_on WHERE problem = ?
          ORDER BY came DESC, platform, version`,
          number,
        )
        .map((row) => ({
          platform: Column.text(row, 'platform'),
          version: Column.text(row, 'version') || null,
          errors: Column.number(row, 'came'),
        }))

    const pages = (number: number): PageOfErrors[] =>
      sql
        .run(
          `SELECT page, came FROM seen_on WHERE problem = ? ORDER BY came DESC, last DESC, page`,
          number,
        )
        .map((row) => ({ page: Column.text(row, 'page'), errors: Column.number(row, 'came') }))

    /** Every problem but those that are only counted: a person chose so, or it is an error of its user. */
    const toRepair = (): readonly Row[] =>
      sql
        .run(
          `SELECT number, place, step, ${CALLED}, ${HARM}, file, words, first FROM problems
          WHERE only_counted IS NULL ORDER BY first, number`,
        )
        .filter((row) => Problem.isMadeBy(sentenceOf(row)))

    /** Those of them that are no error of a user, which may be most of all and have nothing to be read for. */
    const madeByProject = (numbers: readonly number[]): readonly number[] => {
      const those = sql.run(
        `SELECT number, place, step, words FROM json_each(?) CROSS JOIN problems ON number = value`,
        JSON.stringify(numbers),
      )
      return those
        .filter((row) => Problem.isMadeBy(sentenceOf(row)))
        .map((row) => Column.number(row, 'number'))
    }

    const find = (number: number): ProblemKept | null => {
      const [row] = sql.run(
        `SELECT *, ${CALLED}, ${HARM}, ${OUTSIDE_RUNS} FROM problems WHERE number = ?`,
        number,
      )
      if (row === undefined) return null

      const about = aboutOf(row)
      const { place, step } = about
      const first = Column.number(row, 'first')
      const measured = place === MEASURED ? measuredProblems.whole(step) : null
      const versions = place === MEASURED ? [] : versionsSince({ number, place, first })
      return {
        ...about,
        number,
        ...(Column.orNull(row, 'outside_runs') === null ? {} : { isOutsideRuns: true }),
        measured,
        first,
        onlyCounted: Column.orNull(row, 'only_counted') !== null,
        errors: versions.reduce((sum, { errors }) => sum + errors, 0),
        versions,
        pause: Pauses.longest(sql, number),
        ranOn: ranOn(number),
        spots: spots.of(number),
        pages: pages(number),
      }
    }

    return {
      find,
      sentenceOf,
      madeByProject,

      /** A problem that the ledger itself knows of. */
      get: (number: number): ProblemKept => {
        const problem = find(number)
        if (problem === null) throw new Error(`problem ${number} is gone`)
        return problem
      },

      /** When the newest problem of a place began. */
      newest: (place: Place): number =>
        Column.number(
          onlyRow(
            sql.run(`SELECT coalesce(max(first), 0) AS first FROM problems WHERE place = ?`, place),
          ),
          'first',
        ),

      /** Adds an error, as often as it came, to the total of its problem in a version, to what that ran on and to its page. */
      add: (
        { problem, on, times, page }: MetError,
        version: string,
        began: number,
        now: number,
      ): void => {
        sql.run(
          `INSERT INTO errors (problem, version, began, came)
          SELECT ?1, ?2, max(?3, coalesce(max(began), 0)), coalesce(max(came), 0) + ?4
          FROM (SELECT * FROM errors WHERE problem = ?1 AND version = ?2
            ORDER BY began DESC LIMIT 1)
          WHERE true
          ON CONFLICT DO UPDATE SET came = excluded.came`,
          problem,
          version,
          began,
          times,
        )
        for (const [platform, itsVersion] of Object.entries(on)) {
          sql.run(
            `INSERT INTO ran_on (problem, platform, version, came, last) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT DO UPDATE SET came = came + excluded.came, last = excluded.last`,
            problem,
            platform,
            itsVersion ?? NOTHING,
            times,
            now,
          )
        }
        if (page !== null) {
          sql.run(
            `INSERT INTO seen_on (problem, page, came, last) VALUES (?, ?, 1, ?)
            ON CONFLICT DO UPDATE SET came = came + 1, last = excluded.last`,
            problem,
            page,
            now,
          )
        }
      },

      /** Since when a problem is only counted, by what a person chose, or null when it is not. */
      onlyCount: (number: number, since: number | null): void => {
        sql.run(`UPDATE problems SET only_counted = ? WHERE number = ?`, since, number)
      },

      /** What the errors since a moment said that no error said before. */
      cameSince: (moment: number): (KnownSentence | null)[] =>
        sql.run(`SELECT place, step, words FROM problems WHERE first >= ?`, moment).map(sentenceOf),

      /** Every problem to repair whose first error came since a moment, the oldest first. */
      begunSince: (moment: number): readonly ProblemBegun[] =>
        toRepair()
          .filter((row) => Column.number(row, 'first') >= moment)
          .map((row) => ({
            ...aboutOf(row),
            number: Column.number(row, 'number'),
            first: Column.number(row, 'first'),
          })),

      /** When the errors of each problem came, but for those that are only counted. Which day it was is forgotten after 30. */
      erredSince: (moment: number): readonly ErrorsOfHours[] => {
        const those = toRepair().map((row) => ({ number: Column.number(row, 'number'), row }))
        const rows = sql.run(
          `SELECT problem, began, sum(count) AS count FROM (SELECT problem, began, came - coalesce(
              lag(came) OVER (PARTITION BY problem, version ORDER BY began), 0) AS count FROM errors
            WHERE problem IN (SELECT value FROM json_each(?1)))
          WHERE began >= ?2 GROUP BY problem, began`,
          JSON.stringify(those.map(({ number }) => number)),
          moment,
        )
        const came = Map.groupBy(rows, (row) => Column.number(row, 'problem'))
        return those.flatMap(({ number, row: about }) => {
          const its = came.get(number)
          if (its === undefined) return []
          return [
            {
              ...aboutOf(about),
              number,
              pages: pages(number).map(({ page }) => page),
              hours: its.map((row) => ({
                began: Column.number(row, 'began'),
                count: Column.number(row, 'count'),
              })),
            },
          ]
        })
      },

      /** Forgets when errors came, what they ran on and on which pages, up to a moment; how many there were stays. */
      forget: (until: number): void => {
        sql.run(
          `INSERT INTO errors (problem, version, began, came)
          SELECT problem, version, 0, max(came) FROM errors WHERE began BETWEEN 1 AND ?
          GROUP BY problem, version
          ON CONFLICT DO UPDATE SET came = excluded.came`,
          until,
        )
        sql.run(`DELETE FROM errors WHERE began BETWEEN 1 AND ?`, until)
        sql.run(`DELETE FROM ran_on WHERE last <= ?`, until)
        sql.run(`DELETE FROM seen_on WHERE last <= ?`, until)
      },

      /** The moment of the oldest thing that is to be forgotten one day, or null without any. */
      oldest: (): number | null => {
        const [row] = sql.run(
          `SELECT at FROM (SELECT min(began) AS at FROM errors WHERE began > 0
            UNION ALL SELECT min(last) FROM ran_on
            UNION ALL SELECT min(last) FROM seen_on)
          WHERE at IS NOT NULL ORDER BY at LIMIT 1`,
        )
        return row === undefined ? null : Column.number(row, 'at')
      },
    }
  },
} as const
