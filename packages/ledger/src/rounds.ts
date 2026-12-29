import {
  Standing,
  type Budget,
  type InRound,
  Measured,
  type MeasurementTold,
  type Round,
  type State,
} from '@reflex/measuring'
import type { Refused } from './repairs.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

/** Where a measurement stands, and the rounds between which it went over its budget. */
export type StandingKept = Standing & {
  /** The first round of its last time over the budget, and the one before that where there is one. */
  readonly spellFrom: number | null
  readonly spellAfter: number | null
}

export type MeasurementKept = Omit<MeasurementTold, 'measured' | 'budget'> & {
  readonly number: number
  /** Its address within the page of all of them. */
  readonly path: string
  readonly last: number
  readonly standing: StandingKept
}

/** What a measurement was in one round. */
export type InRoundKept = InRound & {
  readonly round: number
  readonly isPushed: boolean
}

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

const SIDES = { under: -1, is: 0, over: 1 } as const

const sideOf = (measured: Measured): keyof typeof SIDES => {
  if ('is' in measured) return 'is'
  return 'under' in measured ? 'under' : 'over'
}

const measuredIn = (row: Row): Measured => {
  const [value, side] = [Column.number(row, 'value'), Column.number(row, 'side')]
  if (side === SIDES.is) return { is: value }
  return side === SIDES.under ? { under: value } : { over: value }
}

const budgetIn = (row: Row): Budget | null => {
  const [atMost, atLeast] = [Column.orNull(row, 'at_most'), Column.orNull(row, 'at_least')]
  if (atMost !== null) return { atMost }
  return atLeast === null ? null : { atLeast }
}

const textOrNull = (row: Row, column: string): string | null =>
  row[column] === null ? null : Column.text(row, column)

const isStanding = (value: object): value is StandingKept => 'spells' in value

const isMoreGoodIn = (row: Row): boolean | null => {
  const more = Column.orNull(row, 'more')
  return more === null ? null : more === 1
}

const measurementIn = (row: Row): MeasurementKept => ({
  number: Column.number(row, 'number'),
  group: Column.text(row, 'family'),
  name: Column.text(row, 'name'),
  path: Column.text(row, 'path'),
  unit: textOrNull(row, 'unit'),
  means: textOrNull(row, 'means'),
  how: textOrNull(row, 'how'),
  isMoreGood: isMoreGoodIn(row),
  last: Column.number(row, 'last'),
  standing: Column.json(row, 'standing', isStanding),
})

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
    const all = (): readonly MeasurementKept[] =>
      sql.run(`SELECT * FROM measurements ORDER BY number`).map(measurementIn)

    const unitOf = ({ group, name }: MeasurementTold): string | null => {
      const [row] = sql.run(
        `SELECT unit FROM measurements WHERE family = ? AND name = ?`,
        group,
        name,
      )
      return row === undefined ? null : textOrNull(row, 'unit')
    }

    /** Its rounds at the end, the first one first. */
    const roundsOf = (measurement: number, most: number, among = 'pushed = 1'): InRoundKept[] =>
      sql
        .run(
          `SELECT measured.*, pushed, speed FROM measured JOIN rounds ON rounds.id = round
          WHERE measurement = ? AND ${among}
          ORDER BY measured.committed DESC, measured.at DESC LIMIT ?`,
          measurement,
          most,
        )
        .map((row) => ({
          round: Column.number(row, 'round'),
          at: Column.number(row, 'at'),
          measured: measuredIn(row),
          budget: budgetIn(row),
          speed: Column.orNull(row, 'speed'),
          isPushed: Column.number(row, 'pushed') === 1,
        }))
        .toReversed()

    const standingOf = (measurement: number, isMoreGood: boolean | null): StandingKept => {
      const rounds = roundsOf(measurement, LOOKED_AT)
      const standing = Standing.of(rounds, { isMoreGood })
      const from = standing.spells.at(-1)?.from
      const roundAt = (nth: number | undefined): number | null => rounds[nth ?? -1]?.round ?? null
      return {
        ...standing,
        spellFrom: roundAt(from),
        spellAfter: from === undefined ? null : roundAt(from - 1),
      }
    }

    /** Works out anew what its rounds tell. */
    const judge = (number: number, isMoreGood: boolean | null): void => {
      sql.run(
        `UPDATE measurements SET standing = ? WHERE number = ?`,
        JSON.stringify(standingOf(number, isMoreGood)),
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

    const NONE = JSON.stringify({
      ...Standing.of([], { isMoreGood: null }),
      spellFrom: null,
      spellAfter: null,
    })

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
      const { commit, committed, at, isPushed, nth, speed, by, link, measurements } = round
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

      const now = measurements.map((told) => {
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
      for (const told of rounds.flatMap(({ measurements }) => measurements)) {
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
          all().map(({ number, standing }) => [number, Standing.state(standing, now)]),
        )
        const touched = new Set(rounds.flatMap(keep))
        // A round that is told again may have less than before.
        sql.run(
          `DELETE FROM measurements WHERE number NOT IN (SELECT DISTINCT measurement FROM measured)`,
        )
        const taken = all().filter(({ number }) => touched.has(number))
        for (const { number, isMoreGood } of taken) judge(number, isMoreGood)
        return {
          taken: all()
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

      /** Every measurement, in the order in which they first came. */
      all,

      /** The last rounds of one, the first one first, also those that count for nothing. */
      of: (measurement: number, most: number): readonly InRoundKept[] =>
        roundsOf(measurement, most, 'true'),
    }
  },
} as const
