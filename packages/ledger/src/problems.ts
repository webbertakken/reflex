import { Course, type Lately } from '@reflex/counting'
import type { Place, Vocabulary } from '@reflex/messages'
import { Problem, type InVersion, type KnownSentence } from '@reflex/problems'
import { MEASURED, MeasuredProblems, type MeasuredWhole } from './measured-problems.ts'
import { NOTHING, sentenceIn, type MetError } from './met-errors.ts'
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
  /** What it ran on, the most common first. */
  readonly ranOn: readonly RanOn[]
  /** Where in the makers' own code it arose, the most common first. */
  readonly spots: readonly SpotOfErrors[]
  /** The pages of a site on which its errors came, the most common first. */
  readonly pages: readonly PageOfErrors[]
}

/** What a problem says of itself, and when it began. */
export type ProblemBegun = AboutProblem & Pick<ProblemKept, 'number' | 'first'>

/** What tells a problem from every other one. */
export type AboutProblem = Pick<ProblemKept, 'place' | 'step' | 'called' | 'file' | 'sentence'>

type Since = Pick<ProblemKept, 'number' | 'first'> & { readonly place: Place }

const HOUR = 3_600_000
const DAY = 24 * HOUR

const PLACES = ['machine', 'browser', 'server', MEASURED] as const

/** What the makers call the step of a problem, or nothing. A file or a group has no such name. */
const CALLED = `coalesce((SELECT name FROM steps_called WHERE steps_called.step = problems.step), '')
  AS called`

/** From when until when a version told something. */
const toldIn = (row: Row) => ({
  from: Column.number(row, 'told_from'),
  to: Column.number(row, 'told_to'),
})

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
              ORDER BY began DESC LIMIT 1), 0) AS runs,
            max(came_out, ?3, (SELECT min(began) FROM runs
              WHERE runs.place = ?2 AND version = name)) AS told_from,
            (SELECT last FROM runs
              WHERE runs.place = ?2 AND version = name ORDER BY began DESC LIMIT 1) AS told_to
          FROM versions WHERE versions.place = ?2 AND heard >= ?3 ORDER BY came_out, name`,
          number,
          place,
          first,
        )
        .map((row) => ({
          version: { name: Column.text(row, 'name'), cameOut: Column.number(row, 'came_out') },
          errors: Column.number(row, 'errors'),
          runs: Column.number(row, 'runs'),
          ...(place === 'server' ? { told: toldIn(row) } : {}),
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
          `SELECT number, place, step, ${CALLED}, file, words, first FROM problems
          WHERE only_counted IS NULL ORDER BY first, number`,
        )
        .filter((row) => Problem.isMadeBy(sentenceOf(row)))

    const find = (number: number): ProblemKept | null => {
      const [row] = sql.run(`SELECT *, ${CALLED} FROM problems WHERE number = ?`, number)
      if (row === undefined) return null

      const about = aboutOf(row)
      const { place, step } = about
      const first = Column.number(row, 'first')
      const measured = place === MEASURED ? measuredProblems.whole(step) : null
      const versions = place === MEASURED ? [] : versionsSince({ number, place, first })
      return {
        ...about,
        number,
        measured,
        first,
        onlyCounted: Column.orNull(row, 'only_counted') !== null,
        errors: versions.reduce((sum, { errors }) => sum + errors, 0),
        versions,
        ranOn: ranOn(number),
        spots: spots.of(number),
        pages: pages(number),
      }
    }

    return {
      find,
      sentenceOf,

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

      /** How many errors came on each of the last days, but for those that are only counted. Which day it was is forgotten after 30. */
      daily: (now: number): Lately => {
        const today = Math.floor(now / DAY)
        const hour = now - (now % HOUR)
        const each = `SELECT began, came - coalesce(
            lag(came) OVER (PARTITION BY problem, version ORDER BY began), 0) AS count FROM errors
            WHERE problem IN (SELECT value FROM json_each(?1))`
        const those = JSON.stringify(toRepair().map((row) => Column.number(row, 'number')))
        const rows = sql.run(
          `SELECT CAST(began / ?2 AS INTEGER) AS day, sum(count) AS count,
            sum(count) FILTER (WHERE began % ?2 < ?3 % ?2) AS until_hour
          FROM (${each}) WHERE began >= ?4 GROUP BY day`,
          those,
          DAY,
          hour,
          (today - Course.days + 1) * DAY,
        )
        const inHours = new Map(
          sql
            .run(
              `SELECT CAST((began - ?2) / ?3 AS INTEGER) AS nth, sum(count) AS count
              FROM (${each}) WHERE began BETWEEN ?2 AND ?4 GROUP BY nth`,
              those,
              hour - Course.hours * HOUR,
              HOUR,
              now,
            )
            .map((row) => [Column.number(row, 'nth'), Column.number(row, 'count')]),
        )
        const by = (column: string): ReadonlyMap<number, number> =>
          new Map(
            rows.map((row) => [today - Column.number(row, 'day'), Column.orNull(row, column) ?? 0]),
          )
        const [whole, until] = [by('count'), by('until_hour')]
        return {
          days: Array.from(
            { length: Course.days },
            (_, nth) => whole.get(Course.days - 1 - nth) ?? 0,
          ),
          untilHour: {
            0: until.get(0) ?? 0,
            1: until.get(1) ?? 0,
            7: until.get(7) ?? 0,
            30: until.get(30) ?? 0,
          },
          hours: Array.from({ length: Course.hours + 1 }, (_, nth) => inHours.get(nth) ?? 0),
        }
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
