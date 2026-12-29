import { Measured, Standing, type MeasurementTold, type Round, type State } from '@reflex/measuring'
import { MeasuredProblems } from './measured-problems.ts'
import {
  Measurements,
  SIDES,
  textOrNull,
  type InRoundKept,
  type RoundOf,
  type StandingKept,
} from './measurements.ts'
import type { Refused } from './repairs.ts'
import { Column, onlyRow, type Sql } from './sql.ts'
import { Tasks } from './tasks.ts'

/** A measurement of a round that was taken, and where it stands with that. */
export type Taken = {
  readonly group: string
  readonly name: string
  readonly path: string
  readonly state: State
  /** Whether it was over its budget, or once over it, before this. */
  readonly was: State | null
}

const HOUR = 3_600_000

/** So many rounds at the end tell where a measurement stands. */
const LOOKED_AT = 400

const roundOf = ({ round, commit, committed, nth, at }: InRoundKept): RoundOf => ({
  round,
  commit,
  committed,
  nth,
  at,
})

const sideOf = (measured: Measured): keyof typeof SIDES => {
  if ('is' in measured) return 'is'
  return 'under' in measured ? 'under' : 'over'
}

const standingOf = (
  rounds: readonly InRoundKept[],
  isMoreGood: boolean | null,
  since: number | null,
): StandingKept => {
  const at = (nth: number | null): RoundOf | null => {
    const round = rounds[nth ?? -1]
    return round === undefined ? null : roundOf(round)
  }
  const having = rounds.filter(({ committed }) => since !== null && committed >= since).length
  const repairedFrom = since === null ? null : rounds.length - having
  const standing = Standing.of(rounds, { isMoreGood, repairedFrom })
  const spell = standing.spells.at(-1)
  const [began, told] = [at(spell?.from ?? null), at(spell?.told ?? null)]
  return {
    ...standing,
    repairedIn: at(repairedFrom),
    spell:
      spell && began && told
        ? {
            began,
            told,
            before: at(spell.from - 1),
            ended: at(spell.mended),
            over: spell.over,
            of: spell.of,
            within: spell.within,
          }
        : null,
  }
}

/** Letters and numbers of any language, with a line between them. */
const pathOf = ({ group, name }: MeasurementTold): string =>
  `${group} ${name}`
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, '-')
    .replaceAll(/^-|-$/g, '') || 'measurement'

const said = ({ group, name }: Pick<MeasurementTold, 'group' | 'name'>): string =>
  `${group}, ${name}`

/** What the makers measured, commit after commit: docs/specs/015-measurements/measurements.md. */
export const Rounds = {
  in: (sql: Sql) => {
    const [measurements, problems, tasks] = [
      Measurements.in(sql),
      MeasuredProblems.in(sql),
      Tasks.in(sql),
    ]

    const unitOf = ({ group, name }: MeasurementTold): string | null => {
      const [row] = sql.run(
        `SELECT unit FROM measurements WHERE family = ? AND name = ?`,
        group,
        name,
      )
      return row === undefined ? null : textOrNull(row, 'unit')
    }

    /**
     * From when on the commits have the repair of a group, or null without one. Until a round has the
     * commit that an agent named, only those are known to have it that were made after that.
     */
    const repairedSince = (group: string): number | null => {
      const number = problems.numberOf(group)
      const task = number === null ? undefined : tasks.current(number)?.task
      if (task?.state !== 'repaired') return null

      const [row] = sql.run(
        `SELECT committed FROM rounds WHERE name GLOB ? || '*' ORDER BY committed LIMIT 1`,
        task.version,
      )
      return row === undefined ? task.at + 1 : Column.number(row, 'committed')
    }

    /** Works out anew what its rounds tell. */
    const judge = (
      { number, isMoreGood }: { readonly number: number; readonly isMoreGood: boolean | null },
      since: number | null,
    ): void => {
      sql.run(
        `UPDATE measurements SET standing = ? WHERE number = ?`,
        JSON.stringify(standingOf(measurements.rounds(number, LOOKED_AT), isMoreGood, since)),
        number,
      )
    }

    /** An address that no other one has. */
    const freePath = (told: MeasurementTold): string => {
      const path = pathOf(told)
      const taken = new Set(
        sql
          .run(`SELECT path FROM measurements WHERE path = ?1 OR path GLOB ?1 || '-*'`, path)
          .map((row) => Column.text(row, 'path')),
      )
      let nth = 1
      while (taken.has(nth === 1 ? path : `${path}-${nth}`)) nth += 1
      return nth === 1 ? path : `${path}-${nth}`
    }

    const NONE = JSON.stringify(standingOf([], null, null))

    /** The number of a measurement, which is there from now on. What was left out stays as it was. */
    const know = (told: MeasurementTold, at: number): number => {
      const { group, name, unit, means, how, isMoreGood } = told
      return Column.number(
        onlyRow(
          sql.run(
            `INSERT INTO measurements (family, name, path, unit, means, how, more, last, standing)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (family, name) DO UPDATE SET unit = coalesce(excluded.unit, unit),
              means = coalesce(excluded.means, means), how = coalesce(excluded.how, how),
              more = coalesce(excluded.more, more), last = max(last, excluded.last)
            RETURNING number`,
            group,
            name,
            freePath(told),
            unit,
            means,
            how,
            isMoreGood === null ? null : Number(isMoreGood),
            at,
            NONE,
          ),
        ),
        'number',
      )
    }

    /** Keeps a round in the place of the same one, and gives the numbers of its measurements. */
    const keep = (round: Round): readonly number[] => {
      const { commit, committed, at, isPushed, nth, speed, by, link } = round
      const id = Column.number(
        onlyRow(
          sql.run(
            `INSERT INTO rounds (name, committed, at, pushed, nth, speed, by, link)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (name, at) DO UPDATE SET committed = excluded.committed,
              pushed = excluded.pushed, nth = excluded.nth, speed = excluded.speed,
              by = excluded.by, link = excluded.link
            RETURNING id`,
            commit,
            committed,
            at,
            Number(isPushed),
            nth,
            speed,
            by,
            link,
          ),
        ),
        'id',
      )
      const before = sql
        .run(`DELETE FROM measured WHERE round = ? RETURNING measurement`, id)
        .map((row) => Column.number(row, 'measurement'))

      const now = round.measurements.map((told) => {
        const { measured, budget } = told
        const number = know(told, at)
        sql.run(
          `INSERT INTO measured (measurement, committed, at, round, value, side, at_most, at_least)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          number,
          committed,
          at,
          id,
          Measured.bound(measured),
          SIDES[sideOf(measured)],
          budget !== null && 'atMost' in budget ? budget.atMost : null,
          budget !== null && 'atLeast' in budget ? budget.atLeast : null,
        )
        return number
      })
      return [...before, ...now]
    }

    /** Why one of these cannot be what it is told to be, or null when each can. */
    const wrongWith = (rounds: readonly Round[], now: number): string | null => {
      const early = rounds.find(({ at }) => at > now + HOUR)
      if (early) return `the round of ${new Date(early.at).toISOString()} is still to come`

      const units = new Map<string, string>()
      for (const told of rounds.flatMap((one) => one.measurements)) {
        if (told.unit === null) continue
        const unit = units.get(said(told)) ?? unitOf(told) ?? told.unit
        units.set(said(told), unit)
        if (unit !== told.unit) return `${said(told)} is told in ${unit}, and not in ${told.unit}`
      }
      return null
    }

    return {
      /** Keeps what was measured, and tells where each of it stands with that. */
      take: (
        rounds: readonly Round[],
        now: number,
      ): { readonly taken: readonly Taken[] } | Refused => {
        const wrong = wrongWith(rounds, now)
        if (wrong !== null) return { refused: wrong }

        const before = new Map(
          measurements.all().map(({ number, standing }) => [number, Standing.state(standing, now)]),
        )
        const touched = new Set(rounds.flatMap(keep))
        // A round that is told again may have less than before.
        sql.run(
          `DELETE FROM measurements WHERE number NOT IN (SELECT DISTINCT measurement FROM measured)`,
        )
        const taken = measurements.all().filter(({ number }) => touched.has(number))
        const since = new Map(
          taken.map(({ group }) => group).map((group) => [group, repairedSince(group)]),
        )
        for (const one of taken) judge(one, since.get(one.group) ?? null)
        return {
          taken: measurements
            .all()
            .filter(({ number }) => touched.has(number))
            .map(({ number, group, name, path, standing }) => ({
              group,
              name,
              path,
              state: Standing.state(standing, now),
              was: before.get(number) ?? null,
            })),
        }
      },

      /** Judges those of a group anew, once an agent named the commit that holds their repair. */
      judge: (group: string): void => {
        const since = repairedSince(group)
        for (const one of measurements.ofGroup(group)) judge(one, since)
      },

      all: measurements.all,

      /** The last rounds of one, the first one first, also those that count for nothing. */
      of: (measurement: number, most: number): readonly InRoundKept[] =>
        measurements.rounds(measurement, most, 'true'),
    }
  },
} as const
